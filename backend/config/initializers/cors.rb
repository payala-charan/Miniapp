Rails.application.config.middleware.insert_before 0, Rack::Cors do
  allow do
    # FRONTEND_URL: deployed frontend origin(s), comma-separated, e.g. https://my-app.vercel.app
    frontend_origins = ENV.fetch("FRONTEND_URL", "").split(",").map { |url| url.strip.chomp("/") }.reject(&:empty?)

    origins "http://localhost:5173", "http://127.0.0.1:5173", *frontend_origins

    resource "*",
      headers: :any,
      expose: ["Content-Disposition"],
      methods: [:get, :post, :put, :patch, :delete, :options, :head]
  end
end
