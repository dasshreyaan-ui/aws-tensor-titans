from ai_extract import parse_json

tests = [
    '```json\n{"title": "Fee", "deadline": "2026-12-20"}\n```',
    '{"title": "Fee", "deadline": null}',
    '{"title": "Fee"}',
]

for t in tests:
    print(parse_json(t))
    