"""Trains Blaze in Google Colab (T4 GPU) and saves the merged model.
Run make_dataset.py first, then:  python train_colab.py [--test]
For the bigger Blaze:             python train_colab.py --base Qwen/Qwen3-4B --run-dir /content/drive/MyDrive/blaze/run-qwen3
The same ChatML text is used for both models, so Pesa's prompt needs no change. A base over 2B parameters is trained in 4 bit
so it fits a T4. With --run-dir on Google Drive, a run that Colab disconnects carries on from its last checkpoint.
--max-hours 8 stops the training in time and keeps the best model so far, for places with a session limit (Kaggle).
--test does a very short run on 64 rows to prove everything works before the real run."""
import argparse, gc, json, os, random, time

HERE = os.path.dirname(os.path.abspath(__file__))
BASE = 'Qwen/Qwen2.5-1.5B-Instruct'
MAX_LEN = 3072
START, END = '<|im_start|>assistant\n', '<|im_end|>'

def encode(text, ids):
    """token ids and labels: Blaze learns only what the assistant writes, never the questions or tool results"""
    inp, lab, pos = [], [], 0
    while True:
        a = text.find(START, pos)
        if a < 0: break
        a += len(START)
        b = text.find(END, a)
        if b < 0: break
        b += len(END)
        head, body = ids(text[pos:a]), ids(text[a:b])
        inp += head + body; lab += [-100] * len(head) + body; pos = b
    tail = ids(text[pos:]); inp += tail; lab += [-100] * len(tail)
    return inp, lab

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--test', action='store_true'); ap.add_argument('--data', default=os.path.join(HERE, 'train.jsonl')); ap.add_argument('--out', default='/content/blaze-merged'); ap.add_argument('--base', default=BASE); ap.add_argument('--run-dir', default='/content/blaze-run'); ap.add_argument('--max-hours', type=float, default=0)
    a = ap.parse_args()
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer, Trainer, TrainerCallback, TrainingArguments
    from peft import LoraConfig, get_peft_model, PeftModel
    if not torch.cuda.is_available(): raise SystemExit('No GPU. In Colab: Runtime, Change runtime type, T4 GPU.')
    tok = AutoTokenizer.from_pretrained(a.base)
    ids = lambda t: tok(t, add_special_tokens=False)['input_ids']
    rows, too_long = [], 0
    for line in open(a.data, encoding='utf-8'):
        if not line.strip(): continue
        inp, lab = encode(json.loads(line)['text'], ids)
        if len(inp) > MAX_LEN: too_long += 1; continue
        rows.append({'input_ids': inp, 'labels': lab})
    random.Random(7).shuffle(rows)
    if a.test: rows, a.run_dir = rows[:64], '/content/blaze-test-run'
    n_val = max(4, len(rows) // 20); val, train = rows[:n_val], rows[n_val:]
    print('rows: %d train, %d validation, %d skipped as too long, longest %d tokens' % (len(train), len(val), too_long, max(len(r['input_ids']) for r in rows)))
    if not train: raise SystemExit('No training rows. Run make_dataset.py first.')

    def collate(batch):
        n = max(len(r['input_ids']) for r in batch); pad = tok.pad_token_id
        return {'input_ids': torch.tensor([r['input_ids'] + [pad] * (n - len(r['input_ids'])) for r in batch]),
                'attention_mask': torch.tensor([[1] * len(r['input_ids']) + [0] * (n - len(r['input_ids'])) for r in batch]),
                'labels': torch.tensor([r['labels'] + [-100] * (n - len(r['labels'])) for r in batch])}

    big = '1.5B' not in a.base
    if big:
        from transformers import BitsAndBytesConfig
        from peft import prepare_model_for_kbit_training
        q = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type='nf4', bnb_4bit_compute_dtype=torch.float16, bnb_4bit_use_double_quant=True)
        model = prepare_model_for_kbit_training(AutoModelForCausalLM.from_pretrained(a.base, quantization_config=q, device_map={'': 0}))
    else:
        model = AutoModelForCausalLM.from_pretrained(a.base, torch_dtype=torch.float16)
    model.config.use_cache = False
    model = get_peft_model(model, LoraConfig(r=16, lora_alpha=32, lora_dropout=0.05, task_type='CAUSAL_LM',
                                             target_modules=['q_proj', 'k_proj', 'v_proj', 'o_proj', 'gate_proj', 'up_proj', 'down_proj']))
    model.enable_input_require_grads()
    epochs = 1 if a.test else 3
    steps = max(1, len(train) // 8) * epochs
    args = TrainingArguments(output_dir=a.run_dir, per_device_train_batch_size=1, per_device_eval_batch_size=1, gradient_accumulation_steps=8,
                             num_train_epochs=epochs, learning_rate=2e-4, lr_scheduler_type='cosine', warmup_steps=max(1, int(steps * 0.03)), fp16=True,
                             gradient_checkpointing=True, logging_steps=10, eval_strategy='epoch' if a.test else 'steps', save_strategy='epoch' if a.test else 'steps', eval_steps=100, save_steps=100, save_total_limit=2,
                             load_best_model_at_end=True, metric_for_best_model='eval_loss', report_to='none')
    began = time.time()
    class StopInTime(TrainerCallback):
        def on_step_end(self, args, state, control, **kw):
            if a.max_hours and time.time() - began > a.max_hours * 3600:
                print('Time limit reached at step %d of %d. Keeping the best model so far.' % (state.global_step, state.max_steps))
                control.should_evaluate = control.should_save = control.should_training_stop = True
            return control
    trainer = Trainer(model=model, args=args, train_dataset=train, eval_dataset=val, data_collator=collate, callbacks=[StopInTime()])
    done = os.path.isdir(a.run_dir) and any(d.startswith('checkpoint-') for d in os.listdir(a.run_dir))
    if done and not a.test: print('Carrying on from the last checkpoint in', a.run_dir)
    trainer.train(resume_from_checkpoint=bool(done and not a.test))
    adapter = '/content/blaze-adapter'; model.save_pretrained(adapter)
    del trainer, model; gc.collect(); torch.cuda.empty_cache()
    base = AutoModelForCausalLM.from_pretrained(a.base, torch_dtype=torch.float16, device_map={'': 'cpu'} if not big else {'': 0})
    merged = PeftModel.from_pretrained(base, adapter).merge_and_unload()
    merged.save_pretrained(a.out); tok.save_pretrained(a.out)
    print('Done. Merged model saved in', a.out)

if __name__ == '__main__': main()
