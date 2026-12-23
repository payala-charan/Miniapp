class Document < ApplicationRecord
  MAX_FILE_SIZE = 15.megabytes

  ALLOWED_EXTENSIONS = %w[
    pdf doc docx xls xlsx csv png jpg jpeg gif
  ].freeze

  ALLOWED_CONTENT_TYPES = %w[
    application/pdf
    application/msword
    application/vnd.openxmlformats-officedocument.wordprocessingml.document
    application/vnd.ms-excel
    application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
    text/csv
    application/csv
    text/plain
    image/png
    image/jpeg
    image/gif
  ].freeze

  IMAGE_CONTENT_TYPES = %w[image/png image/jpeg image/gif].freeze

  belongs_to :user
  has_one_attached :file

  validates :title, presence: true, length: { maximum: 180 }
  validates :category, presence: true, length: { maximum: 60 }
  validate :validate_attached_file

  scope :by_category, ->(cat) { cat.present? ? where(category: cat) : all }
  scope :search_query, lambda { |query|
    return all if query.blank?

    term = "%#{sanitize_sql_like(query.to_s.strip)}%"
    where("title ILIKE :q OR category ILIKE :q OR description ILIKE :q", q: term)
  }

  def extension
    return "" unless file.attached?

    File.extname(file.filename.to_s).delete(".").downcase
  end

  def image?
    return false unless file.attached?

    IMAGE_CONTENT_TYPES.include?(file.content_type)
  end

  def as_api_json
    {
      id: id,
      title: title,
      category: category,
      description: description,
      filename: file.attached? ? file.filename.to_s : nil,
      content_type: file.attached? ? file.content_type : nil,
      byte_size: file.attached? ? file.byte_size : 0,
      extension: extension,
      is_image: image?,
      created_at: created_at,
      updated_at: updated_at
    }
  end

  private

  def validate_attached_file
    unless file.attached?
      errors.add(:file, "must be attached")
      return
    end

    ext = File.extname(file.filename.to_s).delete(".").downcase
    unless ALLOWED_EXTENSIONS.include?(ext)
      errors.add(:file, "format .#{ext.presence || 'unknown'} is not supported. Allowed: PDF, DOC, DOCX, XLS, XLSX, CSV, PNG, JPG, JPEG, GIF")
    end

    unless ALLOWED_CONTENT_TYPES.include?(file.content_type)
      errors.add(:file, "content type (#{file.content_type}) is not allowed")
    end

    if file.byte_size > MAX_FILE_SIZE
      errors.add(:file, "size must be 15 MB or less")
    end
  end
end
