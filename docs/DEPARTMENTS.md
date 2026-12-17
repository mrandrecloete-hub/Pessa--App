# Finance and HR departments

Both Pesa Retail Namibia and Pesa Hospitality Namibia have a Finance department and an HR department. They share one source file, `tools/dept.js` (block DEPT, icons in block DEPTICON from `tools/dept_icons.js`), embedded with `python3 tools/embed_block.py DEPT dept.js 'Store.ready.then(function(){\n  initRefs();'`. Spec: `dept_t`. Everything is saved on the device, like the rest of the app.

## Finance department (owners and managers)
Menu: Manage your business, Finance department (hospitality: the Hospitality group). Dashboard tile: Finance.
- Profit and loss for this month, last month, this quarter, this year or any dates: sales, cost of sales, gross profit, expenses, net profit, margin, takings by payment method, what customers owe, what is owed to suppliers.
- Budgets: a monthly budget for each expense category (and your own categories) against what was really spent, with a warning when a line goes over. Saved in the settings as `finBudgets`.
- Cash flow: money in (cash, card, mobile wallet takings) and out (expenses and supplier payments) day by day with a running total. Credit sales and customer payments on account are not counted as money in.
- Expenses by category with percentages and a six month trend.
- Suppliers and ageing: what is owed, with payments matched to the oldest bills first, grouped 0 to 30, 31 to 60, 61 to 90 and over 90 days.
- Customers who owe you, with credit limits.
- One tap links to the Accountant, VAT summary, Reconciliation, Expenses, Invoices, Reports, Payroll (owner) and the till.
- Every page downloads as CSV. Figures are a working summary, not tax advice, to be confirmed with the relevant authorities and your accountant.

## HR department (owners and managers; employees get My leave and attendance)
Menu: Manage your business, HR department. Dashboard tile: HR (employees: My leave).
- Employees: a directory with an HR profile for each person (job title, type, department, start date, contract end, phone, email, emergency contact, ID number, leave days for the year). Contracts ending within 30 days are listed.
- Leave: annual, sick, family responsibility, unpaid and other leave. Working days leave out weekends and Namibian public holidays (Saturdays can count if the owner switches that on). Balances for the year, a request and approval flow, a check for overlapping leave, a list of who else is off, a Who is off month view, a leave register, and approved leave shows on the calendar. An employee asks for their own leave and the manager or owner decides; the owner decides a manager's request; a decision sends the employee a message.
- Attendance and clock in: the same clock logs as payroll (the Team clock in Pesa Hospitality uses them too).
- Payroll and payslips (owner), Performance, Calendar: the existing pages, now reachable from the department.
- Staff records: notes, training, commendations, warnings, reviews and contract or document references for each person (owners and managers only, deleting needs the removal approval). Training is for internal staff development, as records, not certificates.
- HR reports as CSV: employee directory, leave balances, leave register, hours worked.
- HR settings (owner): the starting leave days for each year. Starting values are 24 annual, 10 sick and 5 family days, editable for the company and for each person. Leave rules, personal data and how long records are kept are to be confirmed with the relevant legal bodies, authorities and entities of Namibia.

## Smart dashboards (2026.10.398)
The HR dashboard, the Finance dashboard and the Accounting page open with what needs the owner, built from the shop's own records. Where a detail is not recorded yet, the page says so instead of guessing. Code: `tools/smart_dash.js` (SMARTDASH block), spec `smartdash_t`.
- HR dashboard: Needs attention (leave to decide, late or not clocked in today, shifts open for more than 12 hours, shifts Pesa closed, contracts ending or ended, probation reviews due, documents not on file, missing start date or emergency contact, low annual leave), each with a button to the page that fixes it. Payroll countdown to pay day with what is missing (hours, open shifts, undecided leave, and for the owner pay rates and the pay run). Staff hours and sales for the last 7 days with the slowest day marked; the owner also sees wage cost against sales (basic pay only, monthly pay spread over the days). Coming up in the next 14 days: public holidays, approved leave, birthdays, contract and probation ends, pay day.
- New fields on the employee profile: usual start time, probation end, birthday, signed contract on file, copy of ID on file. New HR setting (owner): pay day of the month (empty means the last day).
- Finance dashboard: Needs attention (invoices past due, customers over their credit limit, supplier bills older than 60 days, tills left open from an earlier day, lines over budget, finished months not filed, VAT return due when VAT registered, a loss this month), money trends (this month so far against the same days last month, and cash in the books against what is owed), coming up (invoice due dates, recurring invoices, pay day, VAT due, month end).
- Accounting page: the items behind "to review" are listed at the top with a plain explanation and their fix button, then money trends and coming up. Pesa does not see the bank account, so bank balances are only what is recorded in Pesa.

## Not built yet
Public holiday rules other than the Namibian list in the calendar, pro rata leave for people who join part way through the year, leave carried over from one year to the next, bank file exports for payroll, and notification by email or text (decisions are sent as an in app message).
