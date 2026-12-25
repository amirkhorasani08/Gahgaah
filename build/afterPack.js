// Set the exe icon + version info without wine/rcedit (pure JS, resedit).
const fs = require('fs');
const path = require('path');
const ResEdit = require('resedit');
exports.default = async function (ctx) {
  if (ctx.electronPlatformName !== 'win32') return;
  const exe = path.join(ctx.appOutDir, ctx.packager.appInfo.productFilename + '.exe');
  const data = fs.readFileSync(exe);
  const exeObj = ResEdit.NtExecutable.from(data);
  const res = ResEdit.NtExecutableResource.from(exeObj);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, 'icon.ico')));
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(res.entries, 1, 1033, ico.icons.map((i) => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(res.entries)[0];
  const v = ctx.packager.appInfo.version.split('.').map(Number);
  vi.setFileVersion(v[0], v[1], v[2], 0, 1033);
  vi.setProductVersion(v[0], v[1], v[2], 0, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'Gahgaah - Persian calendar', ProductName: 'Gahgaah', CompanyName: 'Amir Khorasani',
    LegalCopyright: 'Amir Khorasani', OriginalFilename: 'Gahgaah.exe', InternalName: 'Gahgaah',
  });
  vi.outputToResourceEntries(res.entries);
  res.outputResource(exeObj);
  fs.writeFileSync(exe, Buffer.from(exeObj.generate()));
};

// Linux: start through a small wrapper with --no-sandbox so the tar.gz and
// AppImage run on every distro (no setuid chrome-sandbox / user namespaces needed).
const _win = exports.default;
exports.default = async function (ctx) {
  if (ctx.electronPlatformName === 'linux') {
    const bin = path.join(ctx.appOutDir, 'gahgaah');
    if (fs.existsSync(bin)) {
      fs.renameSync(bin, bin + '.bin');
      fs.writeFileSync(bin, '#!/bin/sh\nHERE="$(dirname "$(readlink -f "$0")")"\nexec "$HERE/gahgaah.bin" --no-sandbox "$@"\n');
      fs.chmodSync(bin, 0o755);
    }
    return;
  }
  return _win(ctx);
};
