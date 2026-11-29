"""Create an upload bundle with example configuration only, never real secrets."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
output = root / 'preview' / 'portfolio-backend.zip'
output.parent.mkdir(exist_ok=True)
with ZipFile(output, 'w', ZIP_DEFLATED) as archive:
    for section, target in [('public', 'www/portfolio-api'), ('private', 'portfolio-private'), ('bin', 'local-tools')]:
        for file in sorted((root / 'backend' / section).rglob('*')):
            if not file.is_file() or file.name == 'config.php':
                continue
            relative = file.relative_to(root / 'backend' / section)
            # User uploads and runtime files are never part of a deployment bundle.
            if relative.parts[0] == 'uploads' and file.name != '.htaccess':
                continue
            archive.write(file, str(Path(target) / relative))
    archive.write(root / 'docs/BACKEND.md', 'SETUP.md')
with ZipFile(output) as archive:
    assert not any(name.endswith('/config.php') for name in archive.namelist())
print('Created upload bundle:', output)
