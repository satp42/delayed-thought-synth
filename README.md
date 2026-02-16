# delayed-thought-synth
A journaling app where the SLM summarizes or reflects when the phone is charging overnight. Everyone can make an instant-answer AI. We make deferred reasoning AI, tuned for battery and CPU friendliness.

- Implementation magic:
    - Models switch into “batch interpret” mode at night (employs lazy wake scheduling)
    - Quantized summarization model (like Phi-3-mini)
    - Shows “time-shifted intelligence” that feels almost human in pacing.