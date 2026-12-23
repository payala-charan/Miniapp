class CreateBalanceThresholds < ActiveRecord::Migration[7.2]
  def change
    create_table :balance_thresholds do |t|
      t.references :account, null: false, foreign_key: true, index: { unique: true }
      t.decimal :minimum_balance, precision: 12, scale: 2, null: false, default: 0
      t.boolean :is_active, null: false, default: true
      t.datetime :last_alerted_at
      t.decimal :last_alerted_balance, precision: 12, scale: 2

      t.timestamps
    end
  end
end
