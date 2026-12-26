extends SceneTree
# Headless check of the sound source, return and their visual transcription.
const Sound=preload("res://watch09/second_acoustics.gd")
func _initialize():call_deferred("verify")
func verify()->void:
	var clips:=Sound._prepare()
	for side in ["south","north"]:
		var flip:bool=side=="north"
		var source:=Sound.BINS if flip else 0
		var pipe:=0 if flip else Sound.BINS
		var open:PackedFloat32Array=clips[side+"_peaks"]
		var covered:PackedFloat32Array=clips["shut_"+side+"_peaks"]
		var other:PackedFloat32Array=clips[("south" if flip else "north")+"_peaks"]
		var peak:=0.
		for j in Sound.BINS:
			peak=maxf(peak,open[source+j])
			if open[j]!=other[j+Sound.BINS] or open[j+Sound.BINS]!=other[j]:
				push_error("Reversal lost")
				quit(1)
				return
		if peak>.99 or peak<.15 or open[21+source]<=open[21+pipe] or open[38+source]>=open[38+pipe] or covered[38+pipe]>.05:
			push_error("The tap and the delayed reply must be distinct")
			quit(1)
			return
		if clips[side].get_length()!=2.5 or covered!=Sound.peaks(clips["shut_"+side].data):
			quit(1)
			return
	print("SECOND ACOUSTICS PASS two directions, two closures, four stereo traces")
	quit()
