class Habit < ApplicationRecord
  belongs_to :user
  has_many :habit_completions, dependent: :destroy
  has_many :habit_push_deliveries, dependent: :delete_all

  validates :name, presence: true, length: { maximum: 120 }
  validates :reminder_time, format: { with: /\A([01]\d|2[0-3]):[0-5]\d\z/ }, allow_blank: true
  validate :validate_weekdays

  def scheduled_on?(date)
    weekdays.include?(date.wday)
  end

  def current_streak(as_of: Date.current)
    completed_dates = habit_completions.where("completed_on <= ?", as_of).pluck(:completed_on).to_set
    return 0 if completed_dates.empty?

    streak = 0
    cursor = as_of

    # Look back up to 365 days over scheduled weekdays
    365.times do
      if scheduled_on?(cursor)
        if completed_dates.include?(cursor)
          streak += 1
        elsif cursor == as_of
          # Today is still in progress; don't break yesterday's streak yet
        else
          break
        end
      end
      cursor -= 1.day
    end

    streak
  end

  def longest_streak
    dates = habit_completions.order(:completed_on).pluck(:completed_on)
    return 0 if dates.empty?

    completed_set = dates.to_set
    best = 0
    running = 0

    (dates.first..dates.last).each do |day|
      next unless scheduled_on?(day)

      if completed_set.include?(day)
        running += 1
        best = running if running > best
      else
        running = 0
      end
    end

    best
  end

  def consistency_rate(days: 30, as_of: Date.current)
    start_day = [created_at&.to_date || as_of, as_of - (days - 1).days].max
    scheduled_days = (start_day..as_of).count { |d| scheduled_on?(d) }
    return 0.0 if scheduled_days.zero?

    completed = habit_completions.where(completed_on: start_day..as_of).count
    [((completed.to_f / scheduled_days) * 100).round(1), 100.0].min
  end

  def as_api_json(selected_date: Date.current, completion_for_date: nil)
    {
      id: id,
      name: name,
      description: description,
      weekdays: weekdays,
      reminder_time: reminder_time,
      color: color,
      scheduled_on_date: scheduled_on?(selected_date),
      completed_on_date: completion_for_date.present?,
      completion: completion_for_date&.as_api_json,
      current_streak: current_streak,
      longest_streak: longest_streak,
      consistency_30d: consistency_rate(days: 30),
      created_at: created_at
    }
  end

  private

  def validate_weekdays
    if weekdays.blank? || !weekdays.is_a?(Array)
      errors.add(:weekdays, "must include at least one weekday")
      return
    end

    cleaned = weekdays.map(&:to_i).uniq.sort
    if cleaned.any? { |d| d < 0 || d > 6 }
      errors.add(:weekdays, "must contain valid weekday numbers between 0 (Sun) and 6 (Sat)")
    else
      self.weekdays = cleaned
    end
  end
end
