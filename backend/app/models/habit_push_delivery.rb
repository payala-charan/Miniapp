# Records that a habit's reminder was pushed on a given day.
class HabitPushDelivery < ApplicationRecord
  belongs_to :habit

  # Returns the habit ids this call claimed; ids already claimed that day are left out.
  def self.claim(habit_ids, date)
    return [] if habit_ids.empty?

    rows = habit_ids.map { |id| { habit_id: id, delivered_on: date } }
    insert_all(rows, unique_by: %i[habit_id delivered_on], returning: :habit_id).rows.flatten
  end

  def self.release(habit_ids, date)
    where(habit_id: habit_ids, delivered_on: date).delete_all
  end
end
