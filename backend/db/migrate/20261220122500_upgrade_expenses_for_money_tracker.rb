class UpgradeExpensesForMoneyTracker < ActiveRecord::Migration[7.2]
  def up
    change_column :expenses, :amount, :decimal, precision: 12, scale: 2, null: false, default: 0
    add_column :expenses, :transaction_type, :string, null: false, default: "expense"
    add_column :expenses, :category, :string, null: false, default: "General"
    add_column :expenses, :description, :text
    add_column :expenses, :transaction_date, :date, null: false, default: -> { "CURRENT_DATE" }
    add_reference :expenses, :account, foreign_key: true
    add_reference :expenses, :user, foreign_key: true
    add_timestamps :expenses, null: false, default: -> { "CURRENT_TIMESTAMP" }

    add_index :expenses, %i[account_id transaction_date]
    add_index :expenses, %i[account_id transaction_type]
    add_index :expenses, %i[account_id category]
  end

  def down
    remove_index :expenses, %i[account_id category]
    remove_index :expenses, %i[account_id transaction_type]
    remove_index :expenses, %i[account_id transaction_date]
    remove_timestamps :expenses
    remove_reference :expenses, :user, foreign_key: true
    remove_reference :expenses, :account, foreign_key: true
    remove_column :expenses, :transaction_date
    remove_column :expenses, :description
    remove_column :expenses, :category
    remove_column :expenses, :transaction_type
    change_column :expenses, :amount, :decimal
  end
end
