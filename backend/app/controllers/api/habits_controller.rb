module Api
  class HabitsController < ApplicationController
    before_action :authenticate_user!
    before_action :set_habit, only: %i[show update destroy complete uncomplete proof_photo]

    def index
      selected_date = parse_date(params[:date])
      habits = current_user.habits.order(created_at: :asc)

      completions_by_habit = current_user.habit_completions
                                         .with_attached_proof_photo
                                         .where(completed_on: selected_date)
                                         .index_by(&:habit_id)

      serialized = habits.map do |habit|
        habit.as_api_json(
          selected_date: selected_date,
          completion_for_date: completions_by_habit[habit.id]
        )
      end

      scheduled = serialized.select { |h| h[:scheduled_on_date] }
      completed_count = scheduled.count { |h| h[:completed_on_date] }
      scheduled_count = scheduled.length
      percentage = scheduled_count.positive? ? ((completed_count.to_f / scheduled_count) * 100).round(1) : 0.0

      render json: {
        selected_date: selected_date.to_s,
        habits: serialized,
        daily_progress: {
          scheduled_count: scheduled_count,
          completed_count: completed_count,
          pending_count: [scheduled_count - completed_count, 0].max,
          percentage: percentage
        }
      }, status: :ok
    end

    def show
      selected_date = parse_date(params[:date])
      completion = @habit.habit_completions.with_attached_proof_photo.find_by(completed_on: selected_date)
      render json: {
        habit: @habit.as_api_json(selected_date: selected_date, completion_for_date: completion)
      }, status: :ok
    end

    def create
      habit = current_user.habits.build(habit_params)

      if habit.save
        render json: { habit: habit.as_api_json }, status: :created
      else
        render json: { errors: habit.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def update
      if @habit.update(habit_params)
        render json: { habit: @habit.as_api_json }, status: :ok
      else
        render json: { errors: @habit.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def destroy
      @habit.destroy!
      render json: { message: "Habit deleted successfully" }, status: :ok
    end

    def complete
      target_date = parse_date(params[:completed_on] || params[:date])
      completion = @habit.habit_completions.find_or_initialize_by(completed_on: target_date)
      completion.user = current_user
      completion.notes = params[:notes] if params.key?(:notes)
      completion.proof_photo.attach(params[:proof_photo]) if params[:proof_photo].present?

      if completion.save
        render json: {
          completion: completion.as_api_json,
          habit: @habit.as_api_json(selected_date: target_date, completion_for_date: completion)
        }, status: :ok
      else
        render json: { errors: completion.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def uncomplete
      target_date = parse_date(params[:date] || params[:completed_on])
      completion = @habit.habit_completions.find_by(completed_on: target_date)

      if completion
        completion.proof_photo.purge if completion.proof_photo.attached?
        completion.destroy!
      end

      render json: {
        message: "Completion undone",
        habit: @habit.as_api_json(selected_date: target_date, completion_for_date: nil)
      }, status: :ok
    end

    def proof_photo
      target_date = parse_date(params[:date])
      completion = @habit.habit_completions.with_attached_proof_photo.find_by!(completed_on: target_date)

      unless completion.proof_photo.attached?
        return render json: { error: "No proof photo attached" }, status: :not_found
      end

      send_data completion.proof_photo.download,
                filename: completion.proof_photo.filename.to_s,
                type: completion.proof_photo.content_type,
                disposition: "inline"
    rescue ActiveStorage::FileNotFoundError
      render json: { error: "Proof photo is no longer available in storage. Please re-upload it." }, status: :not_found
    end

    # One entry per day for the past year: habits done vs habits scheduled.
    def heatmap
      today = Date.current
      range = (today - 364.days)..today
      habits = current_user.habits
      habits = habits.where(id: params[:habit_id]) if params[:habit_id].present?
      habits = habits.to_a

      completed = current_user.habit_completions
                              .where(completed_on: range, habit_id: habits.map(&:id))
                              .group(:completed_on)
                              .count
      days = range.map do |day|
        scheduled = habits.count { |h| h.created_at.to_date <= day && h.scheduled_on?(day) }
        { date: day, completed: completed.fetch(day, 0), scheduled: scheduled }
      end

      render json: {
        days: days,
        total_completed: completed.values.sum,
        active_days: completed.size
      }, status: :ok
    end

    def analytics
      habits = current_user.habits.to_a
      today = Date.current

      completions_30d = current_user.habit_completions
                                    .where(completed_on: 29.days.ago.to_date..today)
                                    .pluck(:habit_id, :completed_on)
                                    .to_set

      # Daily percentage (today)
      today_scheduled = habits.select { |h| h.scheduled_on?(today) }
      today_completed = today_scheduled.count { |h| completions_30d.include?([h.id, today]) }
      daily_percentage = today_scheduled.any? ? ((today_completed.to_f / today_scheduled.length) * 100).round(1) : 0.0

      # Weekly stats (last 7 days)
      weekly_stats = (6.days.ago.to_date..today).map do |day|
        sched = habits.select { |h| h.scheduled_on?(day) }
        done = sched.count { |h| completions_30d.include?([h.id, day]) }
        pct = sched.any? ? ((done.to_f / sched.length) * 100).round(1) : 0.0
        {
          label: day.strftime("%a"),
          date: day.to_s,
          scheduled: sched.length,
          completed: done,
          percentage: pct
        }
      end

      # Monthly progress (last 4 rolling 7-day weeks)
      monthly_progress = 3.downto(0).map do |week_idx|
        w_end = today - (week_idx * 7).days
        w_start = w_end - 6.days
        sched_total = 0
        done_total = 0

        (w_start..w_end).each do |day|
          habits.each do |h|
            next unless h.scheduled_on?(day)

            sched_total += 1
            done_total += 1 if completions_30d.include?([h.id, day])
          end
        end

        pct = sched_total.positive? ? ((done_total.to_f / sched_total) * 100).round(1) : 0.0
        {
          label: "#{w_start.strftime('%d %b')}",
          scheduled: sched_total,
          completed: done_total,
          percentage: pct
        }
      end

      total_sched_30d = monthly_progress.sum { |w| w[:scheduled] }
      total_done_30d = monthly_progress.sum { |w| w[:completed] }
      overall_consistency = total_sched_30d.positive? ? ((total_done_30d.to_f / total_sched_30d) * 100).round(1) : 0.0

      best_streak = habits.map(&:longest_streak).max || 0
      top_current_streak = habits.map(&:current_streak).max || 0

      recent_history = current_user.habit_completions
                                   .includes(:habit)
                                   .with_attached_proof_photo
                                   .order(completed_on: :desc, id: :desc)
                                   .limit(12)
                                   .map(&:as_api_json)

      render json: {
        daily_percentage: daily_percentage,
        overall_consistency: overall_consistency,
        best_streak: best_streak,
        top_current_streak: top_current_streak,
        total_habits: habits.length,
        weekly_stats: weekly_stats,
        monthly_progress: monthly_progress,
        recent_history: recent_history
      }, status: :ok
    end

    private

    def set_habit
      @habit = current_user.habits.find(params[:id])
    end

    def parse_date(raw)
      raw.present? ? Date.parse(raw.to_s) : Date.current
    rescue ArgumentError
      Date.current
    end

    def habit_params
      params.require(:habit).permit(:name, :description, :reminder_time, :color, weekdays: [])
    end
  end
end
