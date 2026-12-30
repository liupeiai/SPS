"""Rebuild the additional BC03 libraries and BPASS v2.2.1 Salpeter grids (NumPy 2.x)."""
from pathlib import Path
import json, hashlib
import gzip, argparse, re, struct, tarfile
import numpy as np

C = 2.99792458e18  # Å/s
L = 3.828e33       # erg/s
HC = 1.9864458571489285e-8  # erg Å
edges = np.geomspace(200, 25000, 2501)
for edge in [228,504,912,1215.67,1450,1550,3646,4000,6562.8,7000]:
    edges[np.argmin(abs(edges-edge))] = edge
wave = np.sqrt(edges[:-1] * edges[1:]).round(5)

def reduce(w, ll):
    # Sum trapezoids inside each bin separately, retaining very weak EUV signals.
    x = np.unique(np.r_[w[(w>200)&(w<25000)], edges])
    ix = np.searchsorted(x,edges)[:-1]
    uv = np.r_[1450,w[(w>1450)&(w<1550)],1550]
    limits = [np.r_[w[w<t],t] for t in [912,504,228]]
    def pack(row):
        v = np.interp(x,w,row)
        avg = np.add.reduceat((v[1:]+v[:-1])*.5*np.diff(x),ix)/np.diff(edges)
        lnu = np.trapezoid(np.interp(uv,w,row)*uv**2/C,uv)/100
        q = [np.trapezoid(np.interp(xx,w,row)*xx,xx)/HC*1e-13 for xx in limits]
        return np.r_[lnu*1e13,q,avg]
    out = np.array([pack(row) for row in ll],dtype='<f4')
    assert np.isfinite(out).all() and out.min() >= 0
    return out

ROOT = Path(__file__).resolve().parents[1] / 'data'


def record(f):
    """First vector of a little-endian GALAXEV Fortran record, plus its extra fields."""
    size, = struct.unpack('<I', f.read(4))
    block = f.read(size)
    if len(block) != size or struct.unpack('<I', f.read(4))[0] != size:
        raise ValueError('invalid ISED record')
    n, = struct.unpack_from('<I', block)
    return np.frombuffer(block, '<f4', n, 4).astype(float), block[4+4*n:]


def read_bc(f, z, ages, *, raw=False):
    t, hdr = record(f)
    lo, hi, segments, x, ml, mu, mass, stars, norm = struct.unpack_from('<ffi6f', hdr)
    # GALAXEV stores dN/dlog M ∝ M^(-x). Verify the normalization per initial Msun.
    np.testing.assert_allclose([lo, hi, segments, x, ml, mu, mass, stars, norm],
                               [.1, 100, 1, 0, .1, 100, 1, np.log(1000)/99.9, 1/99.9], rtol=2e-6)
    if float(re.search(rb'Z\s*=\s*([0-9.]+)',hdr)[1]) != z:
        raise ValueError('incorrect BC03 metallicity')
    np.testing.assert_allclose(t[:len(ages)]/1e6, ages, rtol=1e-6)
    w, _ = record(f)
    if not (len(w) in {16902, 7125, 2023} and 0<w[0]<200 and w[-1]>25000 and np.all(np.diff(w)>0)):
        raise ValueError('unexpected BC03 wavelengths')
    ll = np.array([record(f)[0] for _ in ages])
    return (w, ll) if raw else reduce(w, ll)


def bpass_core(ll):
    """BPASS has equally spaced 1 A samples. Count the whole threshold bin."""
    w = np.arange(1.,25001.)
    out = reduce(w,ll[:,:25000])
    for index,cut in enumerate([912,504,228],1):
        out[:,index] = (ll[:,:cut] @ w[:cut])/HC*1.e-13
    if not np.isfinite(out).all() or out.min()<0:
        raise ValueError('invalid BPASS rates')
    return out


def read_bp(f, z, ages):
    # Wavelength, then log10(age/yr) = 6, 6.1, ..., 11. Flux per 10^6 Msun.
    np.testing.assert_allclose(10**(np.arange(len(ages))/10), ages, rtol=1e-7)
    with gzip.GzipFile(fileobj=f) as spectra:
        data = np.loadtxt(spectra, max_rows=25000)
    np.testing.assert_array_equal(data[:,0], np.arange(1,25001))
    if data.shape[1]!=52:
        raise ValueError('unexpected BPASS columns')
    return bpass_core(data[:,1:len(ages)+1].T * 1.e-6)


def build(key, path, catalog, grid):
    with path.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != catalog[key]['sha256']:
            raise ValueError(f'expected {catalog[key]["filename"]} from data/sources.json')
    ages = grid['ages'][key[0]]
    rows = {}
    if 'release' in catalog[key]:
        import h5py
        count, per_file, stem = 7, 1, key
        with h5py.File(path) as h:
            w = h['spectra/wavelength'][:]
            if h['spectra/incident'].attrs['Units'] != 'erg/(Hz*s)' or h.attrs['WeightVariable'] != 'initial_masses':
                raise ValueError('incorrect luminosity units or normalization')
            # The first spectrum (zero age in GALAXEV) is labeled 1 yr in these HDF5 files.
            np.testing.assert_allclose(h['axes/ages'][1:len(ages)]/1e6, ages[1:], rtol=1e-6)
            if not (0<w[0]<200 and w[-1]>25000 and np.all(np.diff(w)>0)):
                raise ValueError('unexpected Synthesizer wavelengths')
            stop = np.searchsorted(w,25000)+1
            for j,z in enumerate(h['axes/metallicities'][:]):
                ll = h['spectra/incident'][:len(ages),j,:stop] * (3.e18/3.826e33) / w[:stop]**2
                rows[float(z)] = reduce(w[:stop],ll)
    else:
        if key=='ps':
            pattern = r'spectra-bin-imf135all_100\.z(em5|em4|\d+)\.dat\.gz'
            read, count, per_file, stem = read_bp, 13, 4, 'ps221'
        else:
            variant = {'bt':'hr_xmilesi','bst':'hr_stelib','blt':'lr_BaSeL'}[key]
            pattern = rf'bc2003_z(\d+)_THIMF_{variant}_ssp\.ised'
            read, count, per_file, stem = read_bc, 6, 1, key
        with tarfile.open(path, 'r|gz') as tar:
            for entry in tar:
                match = re.fullmatch(pattern, Path(entry.name).name)
                if match and entry.isfile():
                    code = match[1]
                    z = float('1e-'+code[2:] if code.startswith('em') else '0.'+code)
                    if z in rows:
                        raise ValueError(f'duplicate Z={z}')
                    print(key, z, entry.name, flush=True)
                    rows[z] = read(tar.extractfile(entry), z, ages)
    expected = [grid['sets'][id]['z'] for id in grid['tables'][key[0]][:count]]
    np.testing.assert_array_equal(sorted(rows),expected)
    for id in grid['tables'].get(key,[]):
        del grid['sets'][id]
    ids = grid['tables'][key] = []
    for start in range(0,count,per_file):
        filename = f'grids/{stem}-{start//per_file}'
        batch = expected[start:start+per_file]
        for off,z in enumerate(batch):
            uid = f'{key}_{start+off}'
            ids.append(uid)
            grid['sets'][uid] = dict(z=z,imf=key,file=filename,offset=off,count=len(batch))
        np.stack([rows[z] for z in batch]).astype('<f4').tofile(ROOT/(filename+'.bin'))


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archives',nargs='+',type=Path)
    args = parser.parse_args()
    catalog = json.loads((ROOT/'sources.json').read_text())
    meta = ROOT/'grid.js'
    grid = json.loads(meta.read_text().strip().removeprefix('const GRID=').removesuffix(';'))
    np.testing.assert_allclose(wave,grid['wave'],atol=1e-5,rtol=0)
    for path in args.archives:
        key = {catalog[k]['filename']: k for k in ['bt','ps','bsk','bsc','bss','bst','blk','blc','bls','blt']}[path.name]
        build(key,path,catalog,grid)
    meta.write_text('const GRID='+json.dumps(grid,separators=(',',':'))+';\n')
