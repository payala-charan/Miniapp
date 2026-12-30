# Pushes one grouped reminder for the habits a user still has to do today.
#
# Each habit triggers at most one push per day (see HabitPushDelivery). A user is
# notified again only when another habit becomes due, so finishing one habit of
# an already announced group stays silent.
class HabitPushNotifier
  MAX_BODY_LENGTH = 180

  # Returns the number of users notified.
  def self.notify_all(now: Time.current)
    unless PushSender.configured?
      Rails.logger.warn("[push] skipped, missing #{PushSender.missing_config.join(', ')}")
      return 0
    end

    User.where(id: PushSubscription.active.select(:user_id)).find_each.count do |user|
      new(user, now: now).call == :sent
    rescue StandardError => e
      Rails.logger.error("[push] reminders for user #{user.id} failed: #{e.class}")
      false
    end
  end

  def initialize(user, now: Time.current)
    @user = user
    @now = now.in_time_zone
  end

  # Returns :sent, :not_configured, :no_devices, :nothing_due, :already_notified or :failed.
  def call
    unless PushSender.configured?
      Rails.logger.warn("[push] skipped, missing #{PushSender.missing_config.join(', ')}")
      return :not_configured
    end
    return :no_devices unless @user.push_subscriptions.active.exists?

    habits = due_habits
    return :nothing_due if habits.empty?

    claimed = HabitPushDelivery.claim(habits.map(&:id), today)
    return :already_notified if claimed.empty?

    result = PushSender.deliver(@user, **notification(habits))
    return :sent if result.sent.positive?

    # Nothing reached the user, so let the next run try again.
    HabitPushDelivery.release(claimed, today)
    :failed
  end

  private

  def today
    @now.to_date
  end

  def due_habits
    time = @now.strftime("%H:%M")
    @user.pending_habits(today).select { |habit| habit.reminder_time.present? && habit.reminder_time <= time }
  end

  def notification(habits)
    noun = "habit".pluralize(habits.size)
    names = habits.map(&:name).join(", ")
    {
      title: "Trackit",
      body: "You have #{habits.size} #{noun} left: #{names}".truncate(MAX_BODY_LENGTH),
      url: "/habits",
      tag: "habit-reminder",
      # A phone that was offline still gets the reminder later today, never tomorrow.
      ttl: [ @now.end_of_day - @now, 60 ].max
    }
  end
end
