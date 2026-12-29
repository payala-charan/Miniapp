module Api
  class AnalyticsController < ApplicationController
    before_action :authenticate_user!
    before_action :set_account

    VALID_PERIODS = %w[daily weekly monthly yearly].freeze

    def expenses
      period = VALID_PERIODS.include?(params[:period]) ? params[:period] : "monthly"

      base_scope = @account.expenses
                           .by_category(params[:category])
                           .from_date(params[:start_date])
                           .to_date(params[:end_date])

      buckets = build_buckets(period)
      range_start = buckets.first[:start_date]
      range_end = buckets.last[:end_date]

      window_records = base_scope.where(transaction_date: range_start..range_end).to_a

      series = buckets.map do |bucket|
        in_bucket = window_records.select do |record|
          record.transaction_date >= bucket[:start_date] && record.transaction_date <= bucket[:end_date]
        end

        income = in_bucket.select { |r| r.transaction_type == "income" }.sum { |r| r.amount.to_f }.round(2)
        expense = in_bucket.select { |r| r.transaction_type == "expense" }.sum { |r| r.amount.to_f }.round(2)

        {
          label: bucket[:label],
          start_date: bucket[:start_date].to_s,
          end_date: bucket[:end_date].to_s,
          income: income,
          expense: expense,
          savings: (income - expense).round(2)
        }
      end

      expense_records = window_records.select { |r| r.transaction_type == "expense" }
      total_expenses = expense_records.sum { |r| r.amount.to_f }.round(2)
      total_income = window_records.select { |r| r.transaction_type == "income" }.sum { |r| r.amount.to_f }.round(2)

      grouped = expense_records.group_by(&:category)
      category_distribution = grouped.map do |cat, rows|
        cat_total = rows.sum { |r| r.amount.to_f }.round(2)
        pct = total_expenses.positive? ? ((cat_total / total_expenses) * 100).round(1) : 0.0
        {
          category: cat,
          amount: cat_total,
          percentage: pct,
          count: rows.length
        }
      end.sort_by { |item| -item[:amount] }

      render json: {
        period: period,
        account_id: @account.id,
        currency: current_user.currency || "INR",
        series: series,
        category_distribution: category_distribution,
        totals: {
          total_income: total_income,
          total_expenses: total_expenses,
          net_savings: (total_income - total_expenses).round(2),
          transaction_count: window_records.length
        }
      }, status: :ok
    end

    def compare
      mode = %w[day week month year].include?(params[:mode]) ? params[:mode] : "month"
      range_a = resolve_comparison_range(mode, params[:period_a], default_offset: 0)
      range_b = resolve_comparison_range(mode, params[:period_b], default_offset: 1)

      stats_a = summarize_range(range_a)
      stats_b = summarize_range(range_b)

      render json: {
        mode: mode,
        account_id: @account.id,
        currency: current_user.currency || "INR",
        period_a: stats_a,
        period_b: stats_b,
        deltas: {
          income_diff: (stats_a[:income] - stats_b[:income]).round(2),
          income_pct: percent_change(stats_a[:income], stats_b[:income]),
          expense_diff: (stats_a[:expense] - stats_b[:expense]).round(2),
          expense_pct: percent_change(stats_a[:expense], stats_b[:expense]),
          savings_diff: (stats_a[:savings] - stats_b[:savings]).round(2),
          savings_pct: percent_change(stats_a[:savings], stats_b[:savings])
        },
        chart_data: [
          { metric: "Income", period_a: stats_a[:income], period_b: stats_b[:income] },
          { metric: "Expenses", period_a: stats_a[:expense], period_b: stats_b[:expense] },
          { metric: "Savings", period_a: stats_a[:savings], period_b: stats_b[:savings] }
        ]
      }, status: :ok
    end

    private

    def summarize_range(range_info)
      records = @account.expenses.where(transaction_date: range_info[:start_date]..range_info[:end_date])
      income = records.where(transaction_type: "income").sum(:amount).to_f.round(2)
      expense = records.where(transaction_type: "expense").sum(:amount).to_f.round(2)

      {
        label: range_info[:label],
        start_date: range_info[:start_date].to_s,
        end_date: range_info[:end_date].to_s,
        income: income,
        expense: expense,
        savings: (income - expense).round(2),
        transaction_count: records.count
      }
    end

    def percent_change(current_val, previous_val)
      return nil if previous_val.to_f.zero?

      (((current_val.to_f - previous_val.to_f) / previous_val.to_f.abs) * 100).round(1)
    end

    def resolve_comparison_range(mode, raw_value, default_offset: 0)
      today = Date.current

      case mode
      when "day"
        day = raw_value.present? ? Date.parse(raw_value.to_s) : (today - default_offset.days)
        { label: day.strftime("%d %b %Y"), start_date: day, end_date: day }
      when "week"
        start_day = if raw_value.present? && raw_value.to_s.match?(/\A\d{4}-W\d{2}\z/)
                      year, week = raw_value.to_s.split("-W").map(&:to_i)
                      Date.commercial(year, week, 1)
                    elsif raw_value.present?
                      Date.parse(raw_value.to_s).beginning_of_week(:monday)
                    else
                      (today - default_offset.weeks).beginning_of_week(:monday)
                    end
        end_day = start_day.end_of_week(:monday)
        {
          label: "#{start_day.strftime('%d %b')} – #{end_day.strftime('%d %b')}",
          start_date: start_day,
          end_date: end_day
        }
      when "year"
        year = raw_value.present? ? raw_value.to_i : (today.year - default_offset)
        start_day = Date.new(year, 1, 1)
        end_day = Date.new(year, 12, 31)
        { label: year.to_s, start_date: start_day, end_date: end_day }
      else # month
        month_date = if raw_value.present? && raw_value.to_s.match?(/\A\d{4}-\d{2}\z/)
                       Date.strptime(raw_value.to_s, "%Y-%m")
                     else
                       today.prev_month(default_offset)
                     end
        {
          label: month_date.strftime("%b %Y"),
          start_date: month_date.beginning_of_month,
          end_date: month_date.end_of_month
        }
      end
    rescue ArgumentError
      resolve_comparison_range(mode, nil, default_offset: default_offset)
    end

    def set_account
      @account = if params[:account_id].present?
                   current_user.accounts.find(params[:account_id])
                 else
                   current_user.accounts.order(:id).first
                 end

      return render json: { error: "Account not found" }, status: :forbidden unless @account

      @account.post_due_recurring!
    end

    def build_buckets(period)
      today = Date.current

      case period
      when "daily"
        (13.days.ago.to_date..today).map do |day|
          { label: day.strftime("%d %b"), start_date: day, end_date: day }
        end
      when "weekly"
        7.downto(0).map do |weeks_ago|
          start_day = (today - weeks_ago.weeks).beginning_of_week(:monday)
          end_day = start_day.end_of_week(:monday)
          { label: start_day.strftime("%d %b"), start_date: start_day, end_date: end_day }
        end
      when "yearly"
        4.downto(0).map do |years_ago|
          year_date = today.prev_year(years_ago)
          {
            label: year_date.strftime("%Y"),
            start_date: year_date.beginning_of_year,
            end_date: year_date.end_of_year
          }
        end
      else # monthly (last 12 months)
        11.downto(0).map do |months_ago|
          month_date = today.prev_month(months_ago)
          {
            label: month_date.strftime("%b %y"),
            start_date: month_date.beginning_of_month,
            end_date: month_date.end_of_month
          }
        end
      end
    end
  end
end
