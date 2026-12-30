"""Build matched BPASS v2.2.1 single-star grids and short/long wavelength extensions."""
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys
import tarfile

import h5py
import numpy as np

from build_imf import ROOT, bpass_core, wave

# The display preserves native samples below 200 A. Use integrated bins in the IR.
w = np.arange(1., 100001.)
ir_edges = np.geomspace(25000, 100000, 401).round().astype(int)
ir_wave = np.sqrt(ir_edges[:-1]*ir_edges[1:]).round(5)
blue = w[:200]
red = np.r_[25000, ir_wave, 100000]
scale = 1.e20  # preserve extremely small model values in Float32


def extend(rows):
    # Each input row has a 1 A step. Integrate trapezoids between integer endpoints.
    indices = ir_edges[:-1] - 25000
    ir = rows[:,24999:]
    binned = np.add.reduceat((ir[:,1:]+ir[:,:-1])*.5, indices, axis=1)/np.diff(ir_edges)
    out = np.column_stack((rows[:,:200], ir[:,0], binned, ir[:,-1]))*scale
    result = out.astype('<f4')
    if not np.isfinite(result).all() or result.min()<0:
        raise ValueError('unexpected flux in spectral extension')
    return result


def load_h5(path, metals, ages):
    with h5py.File(path) as h:
        inc = h['spectra/incident']
        if inc.attrs['Units'] != 'erg/(Hz*s)' or h.attrs['WeightVariable'] != 'initial_masses':
            raise ValueError('incorrect HDF5 normalization')
        np.testing.assert_array_equal(h['spectra/wavelength'][:],w)
        np.testing.assert_array_equal(h['axes/metallicities'][:],metals)
        np.testing.assert_allclose(h['axes/ages'][:len(ages)]/1e6,ages,rtol=1e-7)
        for j,z in enumerate(metals):
            yield z, inc[:len(ages),j,:]*(3.e18/3.826e33)/w**2


def load_salpeter(path, key, ages):
    population = 'sin' if key=='ss' else 'bin'
    np.testing.assert_allclose(10**(np.arange(len(ages))/10),ages,rtol=1e-7)
    pattern = rf'spectra-{population}-imf135all_100\.z(em5|em4|\d+)\.dat\.gz'
    with tarfile.open(path,'r|gz') as tar:
        for entry in tar:
            match = re.fullmatch(pattern,Path(entry.name).name)
            if not match or not entry.isfile():
                continue
            code = match[1]
            z = float('1e-'+code[2:] if code.startswith('em') else '0.'+code)
            with gzip.GzipFile(fileobj=tar.extractfile(entry)) as spectra:
                data = np.loadtxt(spectra)
            np.testing.assert_array_equal(data[:,0],w)
            if data.shape[1]!=52:
                raise ValueError('unexpected Salpeter columns')
            yield z, data[:,1:len(ages)+1].T*1.e-6


def build(key, src, grid, directory):
    path = directory/src['filename']
    with path.open('rb') as f:
        if hashlib.file_digest(f,'sha256').hexdigest()!=src['sha256']:
            raise ValueError(f'wrong source file for {key}')
    ages = grid['ages']['p']
    pair = 'p'+key[1:]
    binary = [grid['sets'][i] for i in grid['tables'][pair]]
    metals = [d['z'] for d in binary]
    data = load_salpeter(path,key,ages) if key in ('ss','ps') else load_h5(path,metals,ages)
    core, extra = {}, {}
    for z, rows in data:
        if z in extra:
            raise ValueError(f'duplicate metallicity {z}')
        extra[z] = extend(rows)
        core[z] = bpass_core(rows)
    np.testing.assert_array_equal(sorted(core), metals)
    if key.startswith('s'):
        ids = grid['tables'][key] = []
        for start in range(0,len(metals),4):
            batch = metals[start:start+4]
            file = f'grids/{key}-{start//4}'
            for n,z in enumerate(batch):
                uid = f'{key}_{start+n}'
                ids.append(uid)
                grid['sets'][uid] = dict(z=z,imf=key,file=file,offset=n,count=len(batch))
            np.stack([core[z] for z in batch]).astype('<f4').tofile(ROOT/(file+'.bin'))
    else:
        # Keep the existing spectral bins, including the two hoki reference grids.
        # Only the three photon count columns change to the 1 A sum convention.
        for d in binary:
            file = d.get('file') or grid['tables'][key][metals.index(d['z'])]
            disk = np.fromfile(ROOT/(file+'.bin'),'<f4').reshape(-1,len(ages),len(wave)+4)
            target = disk[d.get('offset',0)]
            np.testing.assert_allclose(target[:,0],core[d['z']][:,0],rtol=3e-5,atol=0)
            target[:,1:4] = core[d['z']][:,1:4]
            disk.tofile(ROOT/(file+'.bin'))
    np.stack([extra[z] for z in metals]).astype('<f4').tofile(ROOT/f'grids/{key}-wide.bin')
    print('OK',key,len(metals),flush=True)


if __name__=='__main__':
    directory = Path(sys.argv[1])
    catalog = json.loads((ROOT/'sources.json').read_text())
    meta = ROOT/'grid.js'
    grid = json.loads(meta.read_text().strip().removeprefix('const GRID=').removesuffix(';'))
    np.testing.assert_allclose(wave,grid['wave'],atol=1.e-5,rtol=0)
    grid['extension'] = dict(blue=blue.tolist(),red=red.tolist(),scale=scale)
    keys = [k for k in catalog if k.startswith(('s','p'))]
    for key in sys.argv[2:] or keys:
        if key not in keys:
            raise ValueError(key)
        build(key,catalog[key],grid,directory)
    meta.write_text('const GRID='+json.dumps(grid,separators=(',',':'))+';\n')
