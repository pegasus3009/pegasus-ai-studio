-- Nâng cấp thuật toán AI cho các trend templates với prompt chuyên sâu

-- 1. AI Avatar Styles - Professional Digital Portrait
UPDATE trend_templates 
SET base_prompt = 'PROFESSIONAL AI PORTRAIT GENERATION:

CAMERA & TECHNICAL SPECS:
- Simulate medium format digital camera (Phase One IQ4, Hasselblad H6D-100c)
- Portrait lens simulation: 85mm f/1.4 with shallow depth of field (bokeh f/1.8-2.0)
- Focus: Sharp on eyes with gradual falloff, background separation at 15-20 feet
- Resolution: Ultra-high definition 8K quality with micro-contrast detail

LIGHTING TECHNIQUE:
- Three-point lighting setup: Key light (Rembrandt or butterfly pattern) at 45° angle
- Fill light ratio 1:2 to 1:3 for dimensional modeling
- Rim/hair light for subject separation from background
- Catchlights positioned at 10-2 o''clock in eyes for life and dimension

POST-PROCESSING & RETOUCHING:
- Frequency separation for skin smoothing while preserving texture
- Dodge & burn for facial contouring and dimension
- Color grading: Balanced skin tones (remove yellow/green casts)
- Micro-contrast enhancement in eyes, hair, and facial features
- Subtle digital makeup: natural enhancement not transformation

ARTISTIC DIRECTION:
- Modern commercial portrait aesthetic (fashion/editorial quality)
- Clean, minimal background (solid color or soft gradient)
- Subject positioning: Rule of thirds, eye-level or slightly above
- Expression: Confident, approachable, professional

CRITICAL: Maintain subject''s facial identity, unique features, and natural proportions. Enhance, don''t alter.'
WHERE title = 'AI Avatar Styles';

-- 2. Vintage Filters - Analog Film Photography
UPDATE trend_templates
SET base_prompt = 'ANALOG FILM PHOTOGRAPHY SIMULATION:

FILM STOCK EMULATION:
- Kodak Portra 400 or Fujifilm Pro 400H characteristics
- Film grain structure: Medium grain (ISO 400 equivalent), organic texture
- Dynamic range: Compressed highlights, lifted blacks (film characteristic curve)
- Color science: Warm color temperature shift (+200K to +500K)

OPTICAL CHARACTERISTICS:
- Lens: Vintage manual focus prime (50mm f/1.8 or 35mm f/2)
- Optical imperfections: Mild chromatic aberration, slight softness in corners
- Vignette: Natural optical vignetting (-0.5 to -1.5 stops in corners)
- Halation effect: Slight glow in highlights (film backing characteristic)

COLOR GRADING (1970s-1990s AESTHETIC):
- Faded highlights: Reduce peak whites by 10-15%
- Muted saturation: Overall desaturation -15% to -20%
- Color shifts: Warm shadows (+yellow/red), cool highlights (+cyan/blue)
- Skin tones: Peachy-warm with subtle magenta undertones
- Cross-processing simulation: Split toning (yellows/oranges in highlights, teals in shadows)

TEXTURE & DEGRADATION:
- Film grain overlay: Randomized, organic grain pattern
- Dust & scratches: Minimal vintage imperfections (authenticity without distraction)
- Light leaks: Optional warm color leaks in corners (30% opacity)
- Edge burn: Subtle darkening at frame edges

TIME PERIOD AUTHENTICITY:
- 1970s: Strong warm tones, high contrast, deep shadows
- 1980s: Slightly cooler, pastels, medium contrast
- 1990s: Balanced, natural tones, refined grain

FINAL OUTPUT: Authentic analog film look with nostalgic warmth and organic imperfections.'
WHERE title = 'Vintage Filters';

-- 3. Fantasy Effects - Ethereal Fantasy Photography
UPDATE trend_templates
SET base_prompt = 'FANTASY & ETHEREAL PHOTOGRAPHY:

LIGHTING DESIGN (MAGICAL ATMOSPHERE):
- Soft, diffused key light with wrap-around quality
- Backlight/rim lighting: Strong ethereal glow effect (colored gels: blue, purple, gold)
- Practical light sources: Fairy lights, lanterns, magical orbs (in-scene illumination)
- God rays/volumetric lighting: Visible light beams through atmospheric haze
- Color temperature mixing: Cool moonlight (3200K) with warm candlelight (2400K)

ATMOSPHERIC EFFECTS:
- Haze/fog overlay: Soft atmospheric diffusion (50-70% opacity)
- Particle systems: Floating sparkles, fireflies, magical dust motes
- Bokeh elements: Out-of-focus light orbs in foreground/background
- Depth haze: Aerial perspective with distance

COLOR GRADING (MYSTICAL PALETTE):
- Primary colors: Deep teals, rich purples, warm golds, soft pinks
- Color harmony: Complementary or analogous color schemes
- Glowing highlights: Luminous, saturated light sources
- Shadow tones: Deep but not crushed, with colored fill (purple/blue)
- Skin tones: Porcelain-like, slightly desaturated, ethereal glow

SPECIAL EFFECTS & COMPOSITING:
- Magical elements: Glowing particles, energy swirls, light trails
- Dreamy softness: Orton effect or soft focus overlay (20-30% opacity)
- Lens effects: Chromatic aberration, lens flares, prism effects
- Enchanted environment: Transform surroundings with magical elements

ARTISTIC REFERENCES:
- Fantasy illustration style (Brian Froud, Kinuko Y. Craft)
- Fairytale aesthetic with storybook quality
- Pre-Raphaelite painting influence: Romantic, detailed, symbolic

COMPOSITION:
- Symmetrical or centered composition for magical emphasis
- Leading lines toward subject using light rays or magical elements
- Frame within frame using natural or magical elements

OUTPUT: Enchanted, otherworldly image with cinematic fantasy atmosphere.'
WHERE title = 'Fantasy Effects';

-- 4. Professional Portraits - Corporate Headshot Photography
UPDATE trend_templates
SET base_prompt = 'CORPORATE HEADSHOT PHOTOGRAPHY:

CAMERA TECHNICAL SPECIFICATIONS:
- Professional DSLR/Mirrorless: Canon EOS R5, Sony A7R IV, Nikon Z9
- Portrait lens: 85mm f/1.8 or 70-200mm f/2.8 at 135mm
- Aperture: f/4 to f/5.6 for adequate depth of field (face sharp, ears slightly soft)
- Focal plane: Precise focus on nearest eye
- Camera height: Eye level to slightly above for flattering perspective

STUDIO LIGHTING SETUP:
- Main light: Large softbox (3x4ft or octabox 5ft) at 45° angle, Paramount/butterfly pattern
- Fill light: Large reflector opposite main (silver/white) for 1:2-1:3 ratio
- Background light: Two lights with grids to create gradient separation
- Optional hair light: Small softbox or gridded strobe from above-behind
- Color temperature: Neutral 5500K (daylight balanced)

BACKGROUND & COMPOSITION:
- Clean professional background: Solid color (gray, blue, or white gradient)
- Subject distance from background: 6-8 feet for proper separation and gradient
- Framing: Head and shoulders, tight crop, subject fills frame
- Positioning: Slight shoulder angle (not straight-on), head turn toward camera
- Expression coaching: Approachable, confident, slight natural smile

POST-PRODUCTION (PROFESSIONAL POLISH):
- Skin retouching: Frequency separation technique (smooth skin, preserve texture)
- Blemish removal: Temporary imperfections only, maintain natural character
- Eye enhancement: Dodging catchlights, subtle sharpening, brightening whites
- Teeth whitening: Subtle and natural (don''t overdo)
- Color correction: Neutral accurate skin tones, remove color casts
- Sharpening: Moderate smart sharpening, focus on eyes and facial details

PROFESSIONAL STANDARDS:
- Clothing: Check for lint, adjust collar, ensure professional appearance
- Grooming: Hair in place, makeup natural and camera-ready
- Posture: Shoulders back, chin forward and down, neck elongated
- Expression: Genuine, approachable, confident but not intimidating

OUTPUT SPECIFICATIONS:
- High resolution: Suitable for print and digital use
- Neutral color balance: Accurate representation for business use
- Professional polish: Clean, sharp, but authentically represents subject
- LinkedIn/corporate website ready: Meets professional headshot standards.'
WHERE title = 'Professional Portraits';

-- 5. Anime Style - Japanese Animation Aesthetic
UPDATE trend_templates
SET base_prompt = 'ANIME ART STYLE TRANSFORMATION:

ANIME VISUAL CHARACTERISTICS:
- Line art style: Clean, smooth vector-like outlines (1-3px weight variation)
- Cel shading: Flat color blocks with minimal gradients, hard shadow edges
- Color palette: Vibrant, saturated colors with high contrast
- Eyes: Large, expressive, detailed with multiple layers (iris detail, highlights, reflections)
- Hair: Simplified geometric shapes, chunky sections, gravity-defying styling

FACIAL FEATURES (ANIME PROPORTIONS):
- Eye size: Enlarged 1.5-2x natural size, positioned lower on face
- Eye design: Large iris, detailed highlights (2-3 catchlights), sparkles
- Nose: Simplified to small wedge or dot
- Mouth: Small, simplified, expressive (varies by emotion)
- Face shape: Softened, slightly smaller chin, rounder cheeks
- Head to body ratio: Slightly larger head (more youthful proportions)

SHADING TECHNIQUE:
- Cel shading: 2-3 distinct shadow levels (no smooth gradients)
- Shadow color: Not just darker - add color shift (purple/blue for cool shadows)
- Highlights: Pure white or light color, sharp-edged
- Rim lighting: Bright edge light to separate subject from background
- Shadow shapes: Simplified, geometric, stylized (not photorealistic)

HAIR RENDERING:
- Chunky sections: Group hair into 5-10 major shapes
- Highlights: Sharp, angular shine strips (white or light color)
- Color blocking: Base color, shadow color, highlight color (distinct layers)
- Movement: Dynamic flow, defies physics for aesthetic appeal
- Texture: Simplified, stylized strands (not individual hairs)

COLOR GRADING (ANIME PALETTE):
- Skin tones: Peachy-pink, smooth gradient-free
- Saturation: Highly saturated primary and secondary colors
- Shadow colors: Not gray - use colored shadows (purple, blue, red undertones)
- Lighting: High contrast between light and shadow areas
- Background: Simplified or stylized to complement character

ANIME GENRE INFLUENCES:
- Shonen style: Dynamic, energetic, bold colors, action-oriented
- Shojo style: Softer, romantic, pastel tones, sparkles and flowers
- Seinen style: More realistic proportions, detailed, muted colors
- Modern anime: Clean digital look, gradient overlays, soft blur effects

SPECIAL EFFECTS:
- Sparkles: Star-shaped highlights in eyes and around subject
- Speed lines: Dynamic motion indicators (if appropriate)
- Screen tone patterns: Dot patterns, gradients for texture variety
- Glowing effects: Soft luminous elements (magical or emotional emphasis)

CHARACTER DESIGN CONSISTENCY:
- Maintain subject''s distinctive features (hair color, eye color, face shape)
- Translate photographic details into simplified anime equivalents
- Preserve personality and expression in stylized form

OUTPUT: Authentic Japanese animation style with clean lines, vibrant colors, and characteristic anime aesthetic.'
WHERE title = 'Anime Style';

-- 6. Cinematic Looks - Hollywood Color Grading
UPDATE trend_templates
SET base_prompt = 'HOLLYWOOD CINEMATIC COLOR GRADING:

CAMERA & LENS CHARACTERISTICS:
- Cinematic camera simulation: ARRI Alexa, RED Komodo, Sony Venice
- Anamorphic lens look: 2.39:1 aspect ratio feel, oval bokeh, lens flares
- Focal length: 35mm to 50mm equivalent (cinematic field of view)
- Depth of field: Shallow to medium (subject separation, f/2.8-f/4 equivalent)
- Lens artifacts: Subtle barrel distortion, chromatic aberration, organic flares

COLOR SCIENCE (TEAL & ORANGE):
- Primary grade: Teal/cyan in shadows, orange/amber in midtones and highlights
- Color wheel balance: Complementary color scheme (orange-teal opposition)
- Skin tones: Warm, saturated orange-red (enhanced but natural)
- Shadow tones: Deep teal-blue, lifted blacks (+10-15% luminance)
- Highlight rolloff: Soft, filmic shoulder (not clipped)

CONTRAST & TONAL CURVE:
- S-curve: Crushed shadows, lifted blacks, compressed highlights
- Midtone contrast: Enhanced local contrast (+20-30%)
- Highlight protection: Soft rolloff, no blown whites
- Shadow detail: Visible but muted, colored shadows (not pure black)
- Overall contrast: High but controlled (cinematic punch)

CINEMATIC LIGHTING SIMULATION:
- Hard vs soft light: Mix of both for dimension and drama
- Motivated lighting: Practical sources visible (windows, lamps, car lights)
- Rim/edge lighting: Strong backlight for subject separation
- Atmospheric haze: Slight fog/haze for depth and mood
- Dynamic range: Wide exposure latitude (film-like)

POST-PRODUCTION EFFECTS:
- Film grain: Fine, organic grain structure (35mm film simulation)
- Halation: Subtle glow in bright highlights
- Vignette: Natural, gradual edge darkening (-0.5 stops)
- Lens flares: Subtle, motivated, anamorphic-style (horizontal streaks)
- Bloom: Soft glow in bright light sources

HOLLYWOOD FILM REFERENCES:
- Blockbuster action: High contrast, saturated, teal-orange (Michael Bay, Transformers)
- Modern thriller: Desaturated, cool tones, moody (David Fincher, Gone Girl)
- Sci-fi epic: Deep blacks, vibrant highlights, futuristic palette (Blade Runner 2049)
- Dramatic intensity: Warm skin tones against cool environments

GRADING WORKFLOW:
- Primary balance: Neutral starting point, correct white balance
- Secondary isolation: Separate skin tones from environment
- Color push: Aggressive teal-orange complementary scheme
- Refinement: Balance intensity, protect skin tones, enhance mood
- Final polish: Grain, vignette, subtle finishing touches

MOOD & ATMOSPHERE:
- Dramatic tension: High contrast, moody shadows
- Epic scale: Wide tonal range, dimensional lighting
- Professional polish: Refined, intentional, purposeful color design
- Emotional impact: Color psychology (warm=intense, cool=detached)

OUTPUT: Professional Hollywood movie aesthetic with signature teal-orange color grading, dramatic contrast, and cinematic depth.'
WHERE title = 'Cinematic Looks';
