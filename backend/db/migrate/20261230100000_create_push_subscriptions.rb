class CreatePushSubscriptions < ActiveRecord::Migration[7.2]
  def change
    create_table :push_subscriptions do |t|
      t.references :user, null: false, foreign_key: true
      t.string :endpoint, null: false
      t.text :p256dh, null: false
      t.string :auth, null: false
      t.string :user_agent
      t.boolean :active, null: false, default: true
      t.timestamps
    end
    add_index :push_subscriptions, :endpoint, unique: true

    # One row per habit per day already pushed. The unique index is what stops
    # repeated or overlapping scheduler runs from sending the same reminder twice.
    create_table :habit_push_deliveries do |t|
      t.references :habit, null: false, foreign_key: { on_delete: :cascade }, index: false
      t.date :delivered_on, null: false
      t.datetime :created_at, null: false, default: -> { "CURRENT_TIMESTAMP" }
    end
    add_index :habit_push_deliveries, %i[habit_id delivered_on], unique: true
  end
end
