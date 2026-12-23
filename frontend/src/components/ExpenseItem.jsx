
function ExpenseItem({ expense }) {
  return (
    <li>
      <span>{expense.name}</span>
      <span>₹{expense.amount.toFixed(2)}</span>
    </li>
  )
}

export default ExpenseItem
