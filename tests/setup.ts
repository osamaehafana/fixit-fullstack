process.env.DATABASE_URL ||= "postgresql://postgres:postgres@localhost:5432/fixit?schema=public";
process.env.JWT_SECRET ||= "test-secret-key-for-vitest";
process.env.CORS_ORIGIN ||= "http://localhost:5173";
