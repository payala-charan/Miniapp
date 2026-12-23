class CreateNotes < ActiveRecord::Migration[7.2]
  def change
    create_table :notes do |t|
      t.references :user, null: false, foreign_key: true
      t.string :title, null: false
      t.text :content, null: false, default: ""
      t.string :category, null: false, default: "General"
      t.boolean :pinned, null: false, default: false

      t.timestamps
    end

    add_index :notes, %i[user_id pinned updated_at]
    add_index :notes, %i[user_id category]
  end
end
