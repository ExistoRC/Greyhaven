shader_type spatial;
render_mode cull_disabled;
varying vec2 ground;
varying flat float stone;
void vertex(){
	ground=VERTEX.xz;
	stone=floor(COLOR.r*8.+.5);
}
float h(vec2 p){
	vec3 q=fract(p.xyx*vec3(.1383,.1591,.1127));
	q+=dot(q,q.yzx+31.17);
	return fract((q.x+q.z)*q.y);
}
float grain(vec2 p){
	vec2 s=floor(p),f=fract(p);
	f=f*f*(3.-2.*f);
	return mix(mix(h(s),h(s+vec2(1,0)),f.x),mix(h(s+vec2(0,1)),h(s+vec2(1)),f.x),f.y);
}
void fragment(){
	vec2 p=ground;
	int k=int(stone);
	float g=grain(p*.41)*.52+grain(p*4.)*.31+grain(p*19.)*.17;
	vec3 c=mix(vec3(.058,.056,.044),vec3(.214,.174,.122),g);
	float rough=.886;
	if(k==0 && (p.y>34.||p.x < -44.||p.x>57.))c=mix(vec3(.039,.057,.036),vec3(.118,.128,.063),g);
	if(k>0){
		vec2 size=k==1?vec2(.338,.194):vec2(.762,.448);
		if(k==3)p=mat2(vec2(.707,.707),vec2(-.707,.707))*p;
		vec2 a=p/size+grain(p*10.)*.03;
		a.x+=.5*mod(floor(a.y),2.);
		vec2 f=fract(a);
		float value=h(floor(a));
		vec2 d=min(f,1.-f)*size;
		float seam=smoothstep(.001,.012,min(d.x,d.y));
		vec3 base=k==1?vec3(.096,.104,.106):(k==2?vec3(.189,.168,.136):(k==3?vec3(.163,.132,.108):vec3(.287,.259,.197)));
		c=base*(.67+value*.37+g*.27)*mix(.53+.47*seam,1.,smoothstep(8.,47.,length(VERTEX)));
		rough=.58+value*.31;
	}
	ALBEDO=c;
	ROUGHNESS=rough;
}
