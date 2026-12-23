class Expense < ActiveRecord::Migration[7.2]
  def change
    create_table :expenses do |t|
      t.string :name
      t.decimal :amount
    end
  end
end
