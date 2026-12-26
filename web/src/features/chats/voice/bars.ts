const count = 40;

// How loud each of 40 equal parts of a sound is, from 0 to 100: the loudest one is 100.
export function toBars(samples: Float32Array) {
  const size = samples.length / count;
  const loudness = Array.from({ length: count }, (_, i) => {
    const part = samples.subarray(Math.floor(i * size), Math.floor((i + 1) * size));
    return Math.sqrt(part.reduce((sum, sample) => sum + sample * sample, 0) / (part.length || 1));
  });
  const loudest = Math.max(...loudness);
  return loudness.map((loud) => (loudest ? Math.round((loud / loudest) * 100) : 0));
}
