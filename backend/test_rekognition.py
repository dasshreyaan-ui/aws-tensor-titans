from extract_notice import extract_notice

with open("samples/image.png", "rb") as f:
    data = f.read()

print(extract_notice(file_bytes=data, file_format="png"))