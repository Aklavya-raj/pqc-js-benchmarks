## Table III. NTT kernels (µs)

| Operation | Median | IQR | P95 |
|---|---:|---:|---:|
| ML-KEM NTT, 7 layers (`Uint16Array`) | 4.61 | 0.19 | 5.15 |
| ML-DSA NTT, 8 layers (`Int32Array`) | 13.99 | 4.59 | 19.45 |
| ML-DSA NTT, rebuilt (control) | 13.40 | 0.62 | 18.18 |
| ML-DSA NTT, 16-bit limbs (ablation) | 16.50 | 0.53 | 27.25 |
| Copy of a 256-entry `Int32Array` | 0.21 | 0.04 | 0.65 |
