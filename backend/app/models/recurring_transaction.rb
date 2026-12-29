class RecurringTransaction < ApplicationRecord
  FREQUENCIES = {
    "weekly" => ->(start, n) { start + n.weeks },
    "monthly" => ->(start, n) { start + n.months },
    "yearly" => ->(start, n) { start + n.years }
  }.freeze

  belongs_to :account
  belongs_to :user, optional: true
  has_many :expenses, dependent: :nullify

  validates :name, presence: true, length: { maximum: 140 }
  validates :amount, presence: true, numericality: { greater_than: 0 }
  validates :transaction_type, inclusion: { in: Expense::TRANSACTION_TYPES }
  validates :category, presence: true, length: { maximum: 60 }
  validates :frequency, inclusion: { in: FREQUENCIES.keys }
  validates :start_date, presence: true
  validate :start_date_not_in_past, if: :will_save_change_to_start_date?
  validate :end_date_after_start

  before_validation :schedule_next_run, if: :schedule_changed?

  scope :due, ->(date = Date.current) { where(active: true).where(next_run_on: ..date) }

  # Posts every occurrence up to today. The row lock stops two simultaneous
  # requests from posting the same occurrence.
  def post_due!(today = Date.current)
    with_lock do
      while active && next_run_on <= today
        break if ended?(next_run_on)

        account.expenses.create!(
          name: name, amount: amount, transaction_type: transaction_type,
          category: category, description: description, user: user,
          transaction_date: next_run_on,
          recurring_transaction: self, recurring_on: next_run_on
        )
        self.last_run_on = next_run_on
        self.next_run_on = occurrence_on_or_after(next_run_on + 1.day)
      end
      self.active = false if ended?(next_run_on)
      save!(validate: false)
    end
  end

  def as_api_json
    {
      id: id,
      account_id: account_id,
      title: name,
      amount: amount.to_f,
      transaction_type: transaction_type,
      category: category,
      description: description,
      frequency: frequency,
      start_date: start_date,
      end_date: end_date,
      next_run_on: next_run_on,
      last_run_on: last_run_on,
      active: active
    }
  end

  private

  def ended?(date)
    end_date.present? && date > end_date
  end

  # Always counted from start_date, so a schedule on the 31st returns to the
  # 31st after a shorter month.
  def occurrence_on_or_after(date)
    step = FREQUENCIES.fetch(frequency)
    n = 0
    n += 1 while step.call(start_date, n) < date
    step.call(start_date, n)
  end

  def schedule_changed?
    new_record? || start_date_changed? || frequency_changed? || (active_changed? && active)
  end

  # Resuming or rescheduling never back-fills missed dates or repeats a posted one.
  def schedule_next_run
    return if start_date.blank? || !FREQUENCIES.key?(frequency)

    earliest = [start_date, Date.current, last_run_on&.next_day].compact.max
    self.next_run_on = occurrence_on_or_after(earliest)
  end

  def start_date_not_in_past
    errors.add(:start_date, "can't be in the past") if start_date.present? && start_date < Date.current
  end

  def end_date_after_start
    return if end_date.blank? || start_date.blank?

    errors.add(:end_date, "must be on or after the start date") if end_date < start_date
  end
end
