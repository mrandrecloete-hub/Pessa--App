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

## Not built yet
Public holiday rules other than the Namibian list in the calendar, pro rata leave for people who join part way through the year, leave carried over from one year to the next, bank file exports for payroll, and notification by email or text (decisions are sent as an in app message).
