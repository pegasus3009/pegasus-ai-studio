-- Add 4 new trend templates with specialized technical prompts

INSERT INTO public.trend_templates (title, description, tag, base_prompt, custom_prompts, display_order, is_active) VALUES
(
  'Black & White Art',
  'Chuyển đổi ảnh thành nghệ thuật đen trắng kinh điển với kỹ thuật Zone System',
  'Classic',
  'Transform this image into fine art black and white photography using advanced monochrome techniques: Apply Ansel Adams Zone System principles with full tonal range from deep blacks (Zone 0-II) to bright whites (Zone VIII-X). Use digital zone mapping to control midtone separation (Zones IV-VI). Implement dodging and burning techniques for selective exposure control. Add slight film grain structure (Tri-X 400 equivalent) for organic texture. Use split toning with subtle warm highlights (5-10% sepia) and cool shadows (5-10% blue) for dimensional depth. Apply edge contrast enhancement and micro-contrast adjustment. Simulate large format camera clarity (4x5 or 8x10 equivalent) with exceptional sharpness and detail retention. Control tonal transitions with smooth gradients and eliminate color cast completely. Emphasize texture, form, and lighting through pure luminance values. Final output should evoke classic fine art photography with museum-quality tonal range and dramatic mood.',
  '[]'::jsonb,
  60,
  true
),
(
  'Pop Art',
  'Tạo hiệu ứng Pop Art sống động phong cách Andy Warhol',
  'Trending',
  'Transform this image into vibrant Pop Art style inspired by Andy Warhol and Roy Lichtenstein: Apply high contrast posterization with 4-6 distinct color levels. Use bold, saturated colors in complementary schemes (cyan-magenta-yellow-black). Implement Ben-Day dot pattern overlay with 20-30 dots per inch for authentic screen printing effect. Add thick black outlines (2-3px) around major forms and subjects using comic book style edge detection. Apply color separation technique with offset registration for authentic silkscreen look. Use flat, solid color fills with no gradients or subtle shading. Add halftone patterns in shadow areas. Implement color blocking with unexpected, non-naturalistic color choices (green faces, blue hair, yellow skin). Increase saturation by 150-200% for maximum visual impact. Add slight grain texture to simulate paper print quality. Optional: duplicate subject 2x2 or 4x4 grid with different color variations per panel. Final result should be bold, graphic, commercial, and instantly recognizable as Pop Art with strong visual punch.',
  '[]'::jsonb,
  61,
  true
),
(
  'Watercolor',
  'Chuyển ảnh thành tranh màu nước nghệ thuật với hiệu ứng pha màu tự nhiên',
  'New',
  'Transform this image into beautiful watercolor painting with authentic artistic techniques: Simulate wet-on-wet technique with soft color bleeding and organic edge diffusion. Apply watercolor paper texture (cold press 300gsm) with visible grain and absorption patterns. Use transparent color layering with luminous quality - lighter values should show paper white underneath. Implement color bleeding effects where adjacent colors naturally blend and create unexpected gradients. Add water bloom effects (cauliflower patterns) in select areas. Use limited color palette (8-12 colors maximum) with natural pigment mixing behavior. Apply brushstroke texture with visible directionality and varied pressure. Create soft, feathered edges on most forms while maintaining some hard edges for contrast. Add subtle granulation effect in wash areas (like cerulean blue or burnt sienna). Implement lifting technique in highlights. Use masking fluid effect to preserve pure white highlights. Add slight color variation within each wash for organic feel. Shadow areas should be transparent and luminous, never muddy. Final artwork should capture the spontaneous, fluid nature of watercolor with dreamy, ethereal quality and authentic painting characteristics.',
  '[]'::jsonb,
  62,
  true
),
(
  'Oil Painting',
  'Biến ảnh thành tranh sơn dầu cổ điển với nét vẽ dày đặc',
  'New',
  'Transform this image into classical oil painting with authentic painting techniques: Apply thick impasto texture with visible brushstrokes and palette knife marks. Simulate canvas weave texture (medium grain linen). Use traditional oil painting color palette with rich, deep pigments. Implement alla prima (wet-on-wet) technique with colors blending directly on canvas. Add directional brushwork following form and structure - short strokes for detail, long strokes for backgrounds. Create thick paint buildup in highlight areas (impasto) and thinner glazes in shadows. Use scumbling technique for textural variation. Apply traditional color mixing with slight color shifts and variations within each area. Add paint texture ridges catching light. Implement chiaroscuro lighting with strong value contrast between light and shadow. Use warm undertones (burnt sienna or raw umber) showing through in places. Apply subtle craquelure (age cracks) for classical painting feel. Add slight varnish sheen effect. Use broken color technique where colors are placed side-by-side rather than perfectly blended. Shadow areas should have rich, deep colors (not pure black). Final painting should evoke old master techniques with dimensional paint surface, rich colors, and masterful brushwork reminiscent of Rembrandt, Vermeer, or Sargent.',
  '[]'::jsonb,
  63,
  true
);