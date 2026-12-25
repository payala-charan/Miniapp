module Api
  class DocumentsController < ApplicationController
    before_action :authenticate_user!
    before_action :set_document, only: %i[show update destroy download]

    def index
      scope = current_user.documents
                          .with_attached_file
                          .by_category(params[:category])
                          .search_query(params[:search])
                          .order(created_at: :desc, id: :desc)

      if params[:file_type].present?
        scope = filter_by_file_type(scope, params[:file_type])
      end

      page = [params.fetch(:page, 1).to_i, 1].max
      per_page = params.fetch(:per_page, 12).to_i.clamp(1, 60)
      total_count = scope.count
      total_pages = [(total_count / per_page.to_f).ceil, 1].max
      paginated = scope.offset((page - 1) * per_page).limit(per_page)

      render json: {
        documents: paginated.map(&:as_api_json),
        pagination: {
          page: page,
          per_page: per_page,
          total_count: total_count,
          total_pages: total_pages
        }
      }, status: :ok
    end

    def show
      render json: { document: @document.as_api_json }, status: :ok
    end

    def create
      uploaded_file = params[:file] || params.dig(:document, :file)
      raw_title = params[:title] || params.dig(:document, :title)
      category = (params[:category] || params.dig(:document, :category)).presence || "General"
      description = params[:description] || params.dig(:document, :description)

      inferred_title = if raw_title.present?
                         raw_title.to_s.strip
                       elsif uploaded_file.respond_to?(:original_filename)
                         File.basename(uploaded_file.original_filename, ".*")
                       else
                         ""
                       end

      document = current_user.documents.build(
        title: inferred_title,
        category: category,
        description: description
      )
      document.file.attach(uploaded_file) if uploaded_file.present?

      if document.save
        render json: { document: document.as_api_json }, status: :created
      else
        render json: { errors: document.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def update
      if @document.update(update_params)
        render json: { document: @document.as_api_json }, status: :ok
      else
        render json: { errors: @document.errors.full_messages }, status: :unprocessable_entity
      end
    end

    def destroy
      @document.file.purge if @document.file.attached?
      @document.destroy!
      render json: { message: "Document deleted successfully" }, status: :ok
    end

    def download
      unless @document.file.attached?
        return render json: { error: "File not found" }, status: :not_found
      end

      ext = @document.extension
      safe_name = @document.title.to_s.gsub(/[^\w\-. ]/, "_").strip
      download_name = if ext.present? && !safe_name.downcase.end_with?(".#{ext}")
                        "#{safe_name}.#{ext}"
                      else
                        @document.file.filename.to_s
                      end

      disposition = params[:inline] == "true" ? "inline" : "attachment"

      send_data @document.file.download,
                filename: download_name,
                type: @document.file.content_type,
                disposition: disposition
    rescue ActiveStorage::FileNotFoundError
      render json: { error: "File is no longer available in storage. Please re-upload it." }, status: :not_found
    end

    private

    def set_document
      @document = current_user.documents.with_attached_file.find(params[:id])
    end

    def update_params
      params.require(:document).permit(:title, :category, :description)
    end

    def filter_by_file_type(scope, file_type)
      case file_type
      when "images"
        scope.joins(file_attachment: :blob)
             .where(active_storage_blobs: { content_type: Document::IMAGE_CONTENT_TYPES })
      when "pdf"
        scope.joins(file_attachment: :blob)
             .where(active_storage_blobs: { content_type: "application/pdf" })
      when "spreadsheets"
        scope.joins(file_attachment: :blob)
             .where(active_storage_blobs: {
               content_type: [
                 "application/vnd.ms-excel",
                 "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                 "text/csv",
                 "application/csv",
                 "text/plain"
               ]
             })
      when "docs"
        scope.joins(file_attachment: :blob)
             .where(active_storage_blobs: {
               content_type: [
                 "application/msword",
                 "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
               ]
             })
      else
        scope
      end
    end
  end
end
