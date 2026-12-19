shader_type spatial;
render_mode cull_disabled, specular_schlick_ggx;

uniform vec4 colour : source_color = vec4(0.5);
uniform float rough = .72;
uniform float metal = .0;
uniform int stock = 0;
varying vec3 p;
varying vec3 n;

float hash(vec2 a) {
	vec3 b=fract(a.xyx*vec3(.1031,.1030,.0973));
	b+=dot(b,b.yzx+33.33);
	return fract((b.x+b.y)*b.z);
}
float noise(vec2 a) {
	vec2 cell=floor(a);
	vec2 f=fract(a);
	f=f*f*(3.-2.*f);
	return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),
			   mix(hash(cell+vec2(0.,1.)),hash(cell+vec2(1.,1.)),f.x),f.y);
}
void vertex(){
	p=VERTEX;
	n=abs(NORMAL);
}
void fragment(){
	vec2 b=(p.xz*n.y+p.xy*n.z+p.zy*n.x)/max(.1,n.x+n.y+n.z);
	float fine=noise(b*486.);
	float wear=noise(b*6.)*.57+noise(b*31.)*.30+fine*.13;
	float k=(wear-.5)*.53+(fine-.5)*.14;
	if(stock==1) {
		vec2 q=b*vec2(2.2,90.);
		q.y+=2.7*noise(b*4.)+.4*sin(q.x*6.);
		k+=(noise(q)-.5)*.48+(noise(q*vec2(3.,6.))-.5)*.23;
	} else if(stock==2) {
		k=.47*k+(noise(b*vec2(111.,1270.))-.5)*.067;
	} else if(stock==3) {
		k+=.4*(noise(b*89.)-.5);
	} else {
		k+=.21*(noise(b*vec2(120.,17.))-.5);
	}
	ALBEDO=colour.rgb*(1.+k);
	ROUGHNESS=clamp(rough+k*.28,.14,1.);
	METALLIC=metal;
	SPECULAR=.46;
}
