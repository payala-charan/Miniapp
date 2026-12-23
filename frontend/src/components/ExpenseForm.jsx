
import { useState } from 'react'

function ExpenseForm({ onAddExpense }) {
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')

  function handleSubmit(event) {
    event.preventDefault()

    onAddExpense({
      id: Date.now(),
      name,
      amount: Number(amount)
    })

    setName('')
    setAmount('')
  }

  return (
    <form onSubmit={handleSubmit}>

      <label>Expense Name</label>
      <input
        type="text"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Enter expense name"
        required
      />

      <label>Amount</label>
      <input
        type="number"
        min="0.01"
        step="0.01"
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        placeholder="Enter amount"
        required
      />

      <button type="submit">
        Add Expense
      </button>

    </form>
  )
}

export default ExpenseForm
