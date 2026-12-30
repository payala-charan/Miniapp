namespace :push do
  desc "Push a reminder to every user whose habits are due and still pending today"
  task send_due_habit_reminders: :environment do
    if PushSender.configured?
      puts "Habit reminders sent to #{HabitPushNotifier.notify_all} user(s)."
    else
      puts "Push skipped: set #{PushSender.missing_config.join(', ')}."
    end
  end
end
