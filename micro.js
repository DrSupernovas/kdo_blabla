// Recopie le son du micro, bloc par bloc.
registerProcessor('micro', class extends AudioWorkletProcessor {
  process([entree]) { if (entree[0]?.length) this.port.postMessage(entree[0].slice()); return true; }
});
