// Coordinates are on the sewing face, in millimetre-like drawing units.
// x follows the feed. y=0 is the trimmed edge of the overlock samples.
const seams = (() => {
  const samples = [
    { id: '514', garment: 'T-shirt side seam', name: 'Four-thread overlock', textile: 'knit', build: 'stacked-edge', rows: [-33, -13], pitch: 18,
      cloth: ['#426899', '#304f79'], thread: ['#f0c568', '#f2ab88', '#f6e3b2', '#e68f6f'],
      faces: ['Two needles join the jersey layers as loops close around both cut edges.', 'The lower looper meets the upper thread at the cut edge. Two needle lines hold the layers together.'] },
    { id: '504', garment: 'Trouser seam allowance', name: 'Three-thread overlock', textile: 'woven', build: 'single-edge', rows: [-30], pitch: 19,
      cloth: ['#a9815e', '#86664a'], thread: ['#493d35', '#614a36', '#fff0cb', '#5d4240'],
      faces: ['The blade trims the fraying edge just before one needle and two loopers bind it.', 'A second looper wraps the underside and meets the top thread along the trimmed edge.'] },
    { id: '406', garment: 'T-shirt sleeve hem', name: 'Twin-needle coverstitch', textile: 'knit', build: 'fold', rows: [-33, -5], pitch: 16,
      cloth: ['#8a5e74', '#735064'], thread: ['#ffe3aa', '#ffe3aa', '#ffcf91', '#f5d6b0'],
      faces: ['Two parallel lines circle the sleeve. Turn it over to find the raw edge of the hem.', 'One looper thread spans the two needle rows, covering the raw edge of the folded jersey.'] },
    { id: '301', garment: 'Woven shirt seam', name: 'Straight lockstitch', textile: 'woven', build: 'stack', rows: [-24], pitch: 18,
      cloth: ['#80a7aa', '#668b91'], thread: ['#334e55', '#334e55', '#f6e5ae', '#fff0c0'],
      faces: ['One needle joins two cotton panels with a straight row set in from their aligned edges.', 'The pale bobbin thread follows the same line. Its joins with the dark needle thread sit inside the layers.'] },
    { id: '304', garment: 'Elastic waistband', name: 'Zigzag lockstitch', textile: 'knit', build: 'elastic', rows: [-32, -6], pitch: 15,
      cloth: ['#b88370', '#855e55'], thread: ['#ffedba', '#f3d5af', '#654249', '#623a40'],
      faces: ['The needle swings across the edge of the ribbed elastic, catching it on alternate bites.', 'The bobbin thread traces the same zigzag through the waistband fabric.'] },
    { id: '401', garment: 'Jeans hem', name: 'Two-thread chainstitch', textile: 'denim', build: 'fold', rows: [-10], pitch: 19,
      cloth: ['#384e6a', '#526880'], thread: ['#f2bc62', '#edc075', '#e3a450', '#edb963'],
      faces: ['A single row of gold thread follows the folded hem of the indigo denim.', 'The needle and looper threads interlink into a chain beneath the fold.'] }
  ];
  const strand = (color, d, role='needle') => ({color, d, role});
  function stitch(sample, i, reverse) {
    const {id,pitch:p,rows,thread:c} = sample;
    const line = (y, color) => strand(color, 'M0 '+y+' Q'+p*.46+' '+(y-.5)+' '+p+' '+y);
    const y = rows[0];
    if (id === '514' || id === '504') {
      const edge = 1.4;
      // Each looper spans its own face and turns around the same edge.
      const loops = reverse
        ? 'M0 '+y+' C2 '+(y+11)+' -2 -2 3 '+edge+' Q7 4 '+(p*.72)+' -2 Q'+(p+1)+' -12 '+p+' '+y
        : 'M2 '+edge+' Q-1 -4 0 '+(y+2)+' Q1 '+(y-2)+' 4 '+(y+1)+' Q'+(p*.72)+' -17 '+(p+2)+' '+edge;
      return [strand(reverse?c[3]:c[2],loops,'loop'), ...rows.map((r,n)=>line(r,c[n])),
        strand(reverse?c[2]:c[3], 'M0 1 Q'+(p*.45)+' 3 '+p+' 1','edge')];
    }
    if (id === '406') {
      if (!reverse) return rows.map((r,n)=>line(r,c[n]));
      const z=rows[1];
      return [
        strand(c[3],'M0 '+y+' C-2 '+(y+7)+' 0 '+(z-3)+' 3 '+z+
          ' Q6 '+(z+3)+' 7 '+(z-1)+' C9 '+(z-8)+' '+(p-4)+' '+(y+4)+' '+p+' '+y,'loop'),
        ...rows.map((r,n)=>strand(c[n],'M-1 '+r+' q2 -3 5 0 q-1 3 -3 2 l'+(p-1)+' -2','needle'))
      ];
    }
    if (id === '304') {
      const start=rows[Math.abs(i%2)], end=rows[Math.abs((i+1)%2)];
      return [strand(reverse?c[3]:c[0],'M0 '+start+' Q'+p*.48+' '+((start+end)/2-.6)+' '+p+' '+end)];
    }
    if (id === '401' && reverse) return [
      strand(c[3],'M0 '+y+' C4 '+(y-5)+' '+(p*.78)+' '+(y-6)+' '+(p+2)+' '+y+' C'+(p*.8)+' '+(y+5)+' 4 '+(y+5)+' 0 '+y,'loop'),
      strand(c[0],'M-1 '+(y+1)+' Q3 '+(y-4)+' 5 '+(y-2)+' L'+p+' '+y)
    ];
    return [line(y,reverse?c[3]:c[0])];
  }
  return {samples, stitch};
})();
