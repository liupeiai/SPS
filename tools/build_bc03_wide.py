"""Retain the native BC03 samples outside the shared optical/UV display grid."""
from pathlib import Path
import json
import sys
import hashlib
import tarfile
import re
import h5py
import numpy as np
from build_imf import read_bc, ROOT, reduce


def spectra(src, path, ages, metals):
    with path.open('rb') as f:
        if hashlib.file_digest(f, 'sha256').hexdigest() != src['sha256']:
            raise ValueError(f'incorrect checksum for {path.name}')
    if 'release' in src:
        with h5py.File(path) as h:
            inc=h['spectra/incident']
            if inc.attrs['Units'] != 'erg/(Hz*s)' or h.attrs['WeightVariable'] != 'initial_masses':
                raise ValueError('incorrect luminosity normalization')
            np.testing.assert_allclose(h['axes/ages'][1:len(ages)]/1e6, ages[1:],rtol=1.e-6)
            np.testing.assert_array_equal(h['axes/metallicities'][:],metals)
            w=h['spectra/wavelength'][:]
            for j,z in enumerate(metals):
                yield z, w, inc[:len(ages),j,:]*(3.e18/3.826e33)/w**2
    else:
        with tarfile.open(path,'r|gz') as tar:
            for f in tar:
                m=re.fullmatch(r'bc2003_z(\d+)_THIMF_.*_ssp.ised',Path(f.name).name)
                if m and f.isfile():
                    z=float('0.'+m[1])
                    yield z, *read_bc(tar.extractfile(f),z,ages,raw=True)


def build(directory):
    meta=ROOT/'grid.js'
    grid=json.loads(meta.read_text().strip().removeprefix('const GRID=').removesuffix(';'))
    catalog=json.loads((ROOT/'sources.json').read_text())
    ext=grid['bcExtension']={'axes':{},'byIMF':{},'block':2,'scale':1.e20}
    ages=grid['ages']['b']
    for key,ids in grid['tables'].items():
        if key[0]!='b':
            continue
        src=catalog[key]
        metals=[grid['sets'][uid]['z'] for uid in ids]
        curves={}
        for z,w,ll in spectra(src,directory/src['filename'],ages,metals):
            # Endpoints 200 and 25000 are interpolated only if absent.
            blue=np.r_[w[w<200],200.]
            red=np.r_[25000.,w[w>25000]]
            if not np.all(np.diff(w)>0) or red[-1]!=360000000 or z in curves:
                raise ValueError(f'inconsistent native grid for {key}')
            axis=dict(blue=blue.round(4).tolist(),red=red.round(4).tolist())
            axis_id=str(len(blue))+'_'+str(len(red))
            if ext['axes'].setdefault(axis_id,axis)!=axis:
                raise ValueError(f'nonmatching wavelengths for {key}')
            ext['byIMF'][key]=axis_id
            core=grid['sets'][ids[metals.index(z)]]
            data=np.fromfile(ROOT/(core.get('file',ids[metals.index(z)])+'.bin'),'<f4').reshape(len(ages),-1)
            np.testing.assert_allclose(data[:,:2],reduce(w,ll)[:,:2],rtol=3e-5,atol=0)
            values=np.array([np.interp(np.r_[blue,red],w,row) for row in ll])
            curves[z]=(values*ext['scale']).astype('<f4')
            if not np.isfinite(curves[z]).all() or curves[z].min()<0:
                raise ValueError('unexpected BC03 luminosity')
        np.testing.assert_array_equal(sorted(curves),metals)
        size=ext['block']
        for j in range(0,len(ids),size):
            np.stack([curves[z] for z in metals[j:j+size]]).astype('<f4').tofile(
                ROOT/f'grids/{key}-wide-{j//size}.bin')
        print('OK',key,axis_id,flush=True)
    meta.write_text('const GRID='+json.dumps(grid,separators=(',',':'))+';\n')


if __name__=='__main__':
    build(Path(sys.argv[1]))
