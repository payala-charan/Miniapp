class CreateRecurringTransactionsAndBudgets < ActiveRecord::Migration[7.2]
  def change
    create_table :recurring_transactions do |t|
      t.references :account, null: false, foreign_key: true
      t.references :user, foreign_key: true
      t.string :name, null: false
      t.decimal :amount, precision: 12, scale: 2, null: false
      t.string :transaction_type, null: false, default: "expense"
      t.string :category, null: false, default: "General"
      t.text :description
      t.string :frequency, null: false, default: "monthly"
      t.date :start_date, null: false
      t.date :end_date
      t.date :next_run_on, null: false
      t.date :last_run_on
      t.boolean :active, null: false, default: true
      t.timestamps
    end
    add_index :recurring_transactions, %i[account_id active next_run_on]

    # recurring_on is the scheduled date, so editing transaction_date later is safe.
    # The unique index guarantees an occurrence can never be posted twice.
    add_reference :expenses, :recurring_transaction, foreign_key: { on_delete: :nullify }, index: false
    add_column :expenses, :recurring_on, :date
    add_index :expenses, %i[recurring_transaction_id recurring_on], unique: true

    create_table :budgets do |t|
      t.references :account, null: false, foreign_key: true, index: false
      t.string :category, null: false
      t.decimal :monthly_limit, precision: 12, scale: 2, null: false
      t.timestamps
    end
    add_index :budgets, %i[account_id category], unique: true

    add_column :notes, :color, :string, null: false, default: "default"
  end
end
