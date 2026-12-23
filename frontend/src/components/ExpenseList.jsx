
import ExpenseItem from './ExpenseItem'

function ExpenseList({ expenses }) {
  return (
    <div>
      <h2>My Expenses</h2>

      {expenses.length === 0 ? (
        <p>No expenses added yet.</p>
      ) : (
        <ul>
          {expenses.map((expense) => (
            <ExpenseItem
              key={expense.id}
              expense={expense}
            />
          ))}
        </ul>
      )}
    </div>
  )
}

export default ExpenseList
