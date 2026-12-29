require "csv"
require "cgi"

module Api
  class ExpensesController < ApplicationController
    before_action :authenticate_user!
    before_action :set_account
    before_action :ensure_can_edit!, only: %i[create update destroy]
    before_action :set_expense, only: %i[show update destroy]

    def index
      @account.post_due_recurring!
      scope = filtered_scope

      page = [params.fetch(:page, 1).to_i, 1].max
      per_page = params.fetch(:per_page, 20).to_i.clamp(1, 100)
      total_count = scope.count
      total_pages = [(total_count / per_page.to_f).ceil, 1].max
      paginated = scope.offset((page - 1) * per_page).limit(per_page)

      render json: {
        expenses: paginated.map(&:as_api_json),
        summary: @account.financial_summary,
        threshold_alert: @account.evaluate_threshold_alert!(record_notification: false),
        account: {
          id: @account.id,
          name: @account.name,
          account_type: @account.account_type,
          role: @account.role_for(current_user)
        },
        pagination: {
          page: page,
          per_page: per_page,
          total_count: total_count,
          total_pages: total_pages
        }
      }, status: :ok
    end

    def export
      @account.post_due_recurring!
      records = filtered_scope.to_a
      format_type = params[:format_type].to_s.downcase
      safe_account = @account.name.parameterize.presence || "account"
      stamp = Date.current.strftime("%Y%m%d")

      if format_type == "excel"
        xml = build_excel_xml(records)
        send_data xml,
                  filename: "#{safe_account}-transactions-#{stamp}.xls",
                  type: "application/vnd.ms-excel; charset=utf-8",
                  disposition: "attachment"
      else
        csv_data = build_csv(records)
        send_data "\uFEFF#{csv_data}",
                  filename: "#{safe_account}-transactions-#{stamp}.csv",
                  type: "text/csv; charset=utf-8",
                  disposition: "attachment"
      end
    end

    def show
      render json: @expense.as_api_json, status: :ok
    end

    def create
      expense = @account.expenses.build(expense_params)
      expense.user = current_user
      expense.transaction_date ||= Date.current

      if expense.save
        render json: {
          expense: expense.as_api_json,
          summary: @account.financial_summary,
          threshold_alert: @account.evaluate_threshold_alert!(record_notification: true),
          budget_alert: @account.budget_alert_for(expense)
        }, status: :created
      else
        render json: { errors: expense.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def update
      if @expense.update(expense_params)
        render json: {
          expense: @expense.as_api_json,
          summary: @account.financial_summary,
          threshold_alert: @account.evaluate_threshold_alert!(record_notification: true),
          budget_alert: budget_inputs_changed? ? @account.budget_alert_for(@expense) : nil
        }, status: :ok
      else
        render json: { errors: @expense.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def destroy
      @expense.destroy!

      render json: {
        message: "Transaction deleted successfully",
        summary: @account.financial_summary,
        threshold_alert: @account.evaluate_threshold_alert!(record_notification: true)
      }, status: :ok
    end

    private

    def set_account
      account_id = params[:account_id] || params.dig(:expense, :account_id)
      @account = if account_id.present?
                   current_user.accounts.find(account_id)
                 else
                   current_user.accounts.order(:id).first
                 end

      return if @account

      render json: { error: "Account not found or access denied" }, status: :forbidden
    end

    def set_expense
      @expense = @account.expenses.find(params[:id])
    end

    def budget_inputs_changed?
      (@expense.saved_changes.keys & %w[amount category transaction_type transaction_date]).any?
    end

    def ensure_can_edit!
      return if @account.editable_by?(current_user)

      render json: { error: "You have view-only access to this account." }, status: :forbidden
    end

    def filtered_scope
      @account.expenses
              .includes(:user)
              .by_type(params[:transaction_type])
              .by_category(params[:category])
              .from_date(params[:start_date])
              .to_date(params[:end_date])
              .search_query(params[:search])
              .order(transaction_date: :desc, id: :desc)
    end

    def build_csv(records)
      CSV.generate(headers: true) do |csv|
        csv << ["Date", "Title", "Type", "Category", "Amount (INR)", "Description", "Added By"]
        records.each do |tx|
          csv << [
            tx.transaction_date.to_s,
            tx.name,
            tx.transaction_type.capitalize,
            tx.category,
            format("%.2f", tx.amount.to_f),
            tx.description.to_s,
            tx.user&.name.to_s
          ]
        end
      end
    end

    def build_excel_xml(records)
      esc = ->(value) { CGI.escapeHTML(value.to_s) }
      headers = ["Date", "Title", "Type", "Category", "Amount (INR)", "Description", "Added By"]

      header_cells = headers.map do |h|
        %(<Cell ss:StyleID="Header"><Data ss:Type="String">#{esc.call(h)}</Data></Cell>)
      end.join

      data_rows = records.map do |tx|
        <<~ROW
          <Row>
            <Cell><Data ss:Type="String">#{esc.call(tx.transaction_date)}</Data></Cell>
            <Cell><Data ss:Type="String">#{esc.call(tx.name)}</Data></Cell>
            <Cell><Data ss:Type="String">#{esc.call(tx.transaction_type.capitalize)}</Data></Cell>
            <Cell><Data ss:Type="String">#{esc.call(tx.category)}</Data></Cell>
            <Cell><Data ss:Type="Number">#{format("%.2f", tx.amount.to_f)}</Data></Cell>
            <Cell><Data ss:Type="String">#{esc.call(tx.description)}</Data></Cell>
            <Cell><Data ss:Type="String">#{esc.call(tx.user&.name)}</Data></Cell>
          </Row>
        ROW
      end.join

      <<~XML
        <?xml version="1.0" encoding="UTF-8"?>
        <?mso-application progid="Excel.Sheet"?>
        <Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
                  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
          <Styles>
            <Style ss:ID="Header">
              <Font ss:Bold="1" ss:Color="#FFFFFF"/>
              <Interior ss:Color="#4F46E5" ss:Pattern="Solid"/>
            </Style>
          </Styles>
          <Worksheet ss:Name="Transactions">
            <Table>
              <Row>#{header_cells}</Row>
              #{data_rows}
            </Table>
          </Worksheet>
        </Workbook>
      XML
    end

    def expense_params
      raw = params.require(:expense).permit(
        :title,
        :name,
        :amount,
        :transaction_type,
        :category,
        :description,
        :transaction_date
      )
      # Support both `title` and `name` seamlessly
      if raw[:title].present? && raw[:name].blank?
        raw[:name] = raw.delete(:title)
      else
        raw.delete(:title)
      end
      raw
    end
  end
end
