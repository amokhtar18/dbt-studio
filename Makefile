.PHONY: dev backend frontend build docker docker-build lint test clean install

dev:
	@echo "Starting backend and frontend..."
	$(MAKE) -j2 backend frontend

backend:
	cd backend && flask --app app run --debug --port 5000

frontend:
	cd frontend && npm run dev

build:
	cd frontend && npm run build

docker:
	docker compose up

docker-build:
	docker compose build

lint:
	cd backend && ruff check .

test:
	cd backend && pytest

clean:
	rm -rf frontend/dist
	rm -rf backend/__pycache__
	rm -rf backend/.pytest_cache
	rm -rf backend/.ruff_cache
	find backend -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
	find backend -name "*.pyc" -delete 2>/dev/null || true

install:
	cd backend && pip install -e ".[dev]"
	cd frontend && npm install
