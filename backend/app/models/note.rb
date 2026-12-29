class Note < ApplicationRecord
  COLORS = %w[default red amber green blue purple].freeze

  belongs_to :user

  validates :color, inclusion: { in: COLORS }
  validates :title, presence: true, length: { maximum: 160 }
  validates :content, presence: true
  validates :category, presence: true, length: { maximum: 60 }

  scope :by_category, ->(cat) { cat.present? ? where(category: cat) : all }
  scope :pinned_filter, ->(val) { val.to_s == "true" ? where(pinned: true) : all }
  scope :search_query, lambda { |query|
    return all if query.blank?

    term = "%#{sanitize_sql_like(query.to_s.strip)}%"
    where("title ILIKE :q OR content ILIKE :q OR category ILIKE :q", q: term)
  }

  def as_api_json
    {
      id: id,
      title: title,
      content: content,
      category: category,
      pinned: pinned,
      color: color,
      created_at: created_at,
      updated_at: updated_at
    }
  end
end
