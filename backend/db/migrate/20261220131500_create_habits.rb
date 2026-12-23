class CreateHabits < ActiveRecord::Migration[7.2]
  def change
    create_table :habits do |t|
      t.references :user, null: false, foreign_key: true
      t.string :name, null: false
      t.text :description
      t.integer :weekdays, array: true, null: false, default: [0, 1, 2, 3, 4, 5, 6]
      t.string :reminder_time
      t.string :color, null: false, default: "#6366f1"

      t.timestamps
    end

    add_index :habits, %i[user_id created_at]
  end
end
