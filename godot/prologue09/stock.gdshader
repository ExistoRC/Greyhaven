shader_type canvas_item;
render_mode unshaded;
uniform float t;
uniform float iris = 1.;
uniform float chill;
uniform float amount = .0015;

void fragment(){
	vec2 q=UV-.5;
	vec2 spread=q*dot(q,q)*amount;
	vec3 ink=texture(TEXTURE,UV).rgb;
	ink.r=texture(TEXTURE,UV+spread).r;
	ink.b=texture(TEXTURE,UV-spread).b;
	float vignette=1.-.54*smoothstep(.08,.49,dot(q,q));
	vec2 f=FRAGCOORD.xy+vec2(fract(floor(t*18.)*.13431)*281.);
	float grain=fract(52.982*fract(dot(f,vec2(.06711056,.00583715))))-.5;
	float tone=dot(ink,vec3(.24,.65,.11));
	ink=mix(ink,vec3(tone),.17);
	ink=ink*vec3(1.008,.993,.967)+vec3(-.027,.004,.027)*chill;
	ink=(ink-.235)*1.112+.209;
	ink+=vec3(-.005,.008,.02)*max(0.,1.-tone*2.);
	ink+=vec3(.017,.022,.025)+grain*.032;
	COLOR=vec4(ink*vignette*iris,1.);
}
