const names = {ledger:'Order ledger',key:'Ribbon key',lens:'Magnifying glass',paper:'The Gazette',photo:'Family photograph',vise:'Bench vise',lamp:'Brass lamp'};
// Centre coordinates and widths in percent of the workshop. The order also sets depth.
const defaults = {
  paper:[12,73,17,-8], ledger:[18,82,23,3], photo:[33,70,8,-9],
  key:[50,79,19,-5], vise:[74,68,15,0], lens:[79,87,12,-7], lamp:[92,61,13,0]
};
const endings = {
  warm:{
    title:'Two cups of tea',
    lines:[
      ['Arthur Bell','Margaret? I had a whole speech in mind. I’m afraid I’ve lost the first line.'],
      ['Margaret Ellis','You could ask me how I take my tea. You used to let me have half a lump of sugar.'],
      ['Arthur Bell','How do you take your tea, Margaret?'],
      ['Margaret Ellis','Two, these days. Come on. I’ll show you where I keep the cups.']
    ],
    after:'At closing time, two cups sit on the bakery windowsill. One has a chip in its rim. The other still has a price ticket on the bottom.'
  },
  hurt:{
    title:'The wrong name',
    lines:[
      ['Arthur Bell','I’m sorry, madam. I thought they were bringing my little girl. Are you her mother?'],
      ['Margaret Ellis','No, Father. I’m the one you sent out for the milk.'],
      ['Arthur Bell','Oh, Maggie. I didn’t know where to look for you.'],
      ['Margaret Ellis','I waited on that corner every morning for a year. I think you can give me until tomorrow.']
    ],
    after:'Margaret leaves alone. Arthur sets a small loaf on the step of the workshop. Inside the wrapping is a note in a shaky hand. “For tomorrow.”'
  },
  letter:{
    title:'A letter across the street',
    lines:[
      ['Margaret Ellis','Would you take him this? I’ve written it a hundred times. I never had an address.'],
      ['Arthur Bell','It says she kept the bell from the shop door. She wants to know if I’d like it back.'],
      ['Arthur Bell','May I borrow your pencil? I’d like to ask if she’ll help me hang it.']
    ],
    after:'You slip his reply under Margaret’s door. When you return, Arthur has set a ladder beside the empty hook above the bakery door.'
  }
};
function initial() {
  return {
    phase:'work', layout:Object.fromEntries(Object.entries(defaults).map(([id,v])=>[id,v.slice(0,2)])),
    order:Object.keys(defaults),
    fitted:null,
    asked:false, stamp:false, surname:false, address:false, shadow:false, fixed:false,
    evidence:[], prepared:false, consent:false, outcome:null, line:0
  };
}
function objective(s) {
  if(s.phase==='return') return 'Look through the window. The bakery has returned.';
  if(s.phase==='evening') return 'Close the workshop for the night.';
  if(s.phase==='meeting') return 'Listen to Margaret and Arthur.';
  if(s.phase==='end') return 'The bakery case is complete.';
  if(s.phase==='visit') {
    if(!s.evidence.length) return 'Show Arthur the photograph or the newspaper.';
    if(s.evidence.length===1) return s.evidence[0]==='photo'?'Show Arthur the date on The Gazette.':'Show Arthur the photograph of his daughter.';
    if(!s.prepared) return 'Find out what Arthur needs before the meeting.';
    if(!s.consent) return 'Speak to Margaret before bringing them together.';
    return 'Decide how to bring them together.';
  }
  if(!s.stamp) return 'Turn the broken key over to examine its maker’s mark.';
  if(!s.surname) return 'Read the back of the photograph to find the family name.';
  if(!s.address) return 'Match the mark and family name to an order in the ledger.';
  if(!s.shadow) return 'Hold the key in the lamplight over a blank sheet.';
  return 'Use the vise to fit a replacement bit and test the key.';
}

function conversation(s) {
  const margaret='Margaret Ellis', arthur='Arthur Bell';
  switch(s.phase) {
    case 'work':
      if(s.shadow) return [margaret,'There’s a piece in the shadow where the brass has snapped clean off. Could you make it whole again?', [['vise','Fit a new bit']]];
      if(s.address) return [margaret,'Blackthorn Street. Yes. I can still hear the bell above the door. What did the locksmith write in the margin?', [['lamp','Try the lamp']]];
      if(s.stamp && s.surname) return [margaret,'Father always said a good locksmith kept better records than the town clerk.', [['ledger','Check the ledger']]];
      if(s.stamp) return [margaret,'Two ears of wheat. He used to cut that pattern into the crust of every loaf.', [['photo','Examine the photograph']]];
      if(s.asked) return [margaret,'He sent me out for milk. When I came back, the whole street was gone. All I had was this key and a bottle of milk.',[['key','Examine the key']]];
      if(s.surname) return [margaret,'I was Margaret Bell then. Father tied that red ribbon on my key so I wouldn’t lose it.',[['key','Examine the key']]];
      return [margaret,'This was my father’s key. I’ve kept it for forty years. Do you think you could mend it?', [['ask','Ask about her father'],['key','Examine the key']]];
    case 'evening':
      return [margaret,'That’s our shop. And somebody’s moving about inside. Please… give me until morning.',[['sleep','Close for the night']]];
    case 'visit':
      if(!s.evidence.length) return [arthur,'Have you seen my little girl? Nine years old, two plaits. I only sent her round the corner for milk.', [['show-photo','Show the photograph'],['show-paper','Show The Gazette']]];
      if(s.evidence.length===1) return s.evidence[0]==='photo'
        ? [arthur,'That’s Maggie! We sat for that on Monday. How did the edges get so worn?', [['show-paper','Show him the date']]]
        : [arthur,'1897? It was 1857 when I put the loaves in. How old would my little girl be today?', [['show-photo','Show him the photograph']]];
      if(!s.prepared) return [arthur,'Forty years. You’re telling me my Maggie is forty-nine? I keep looking down the road for a child.', [['prepare',s.asked?'Tell him about the bottle of milk':'Give him time to talk'],['rush','Bring Margaret in now'],['letter','Offer to carry a letter']]];
      if(!s.consent) return [arthur,s.asked?'She got the milk, then. I was afraid she’d lost her way. It was me who went missing. Will you ask her if she wants to see me?':'I’ve missed a lifetime. I’d like to know what she’s done with it. Will you ask her if she wants to see me?', [['consent','Speak to Margaret privately'],['rush','Bring her in without asking'],['letter','Offer to carry a letter']]];
      return [margaret,'Yes, I’m ready. But introduce me as Margaret, will you? I haven’t been Maggie in a very long time.', [['warm','Introduce her as Margaret'],['letter','Offer to deliver her letter first']]];
    case 'meeting': {
      const lines=endings[s.outcome].lines;
      return [...lines[s.line], [['next', s.line===lines.length-1?'Finish the visit':s.outcome==='letter'&&s.line===0?'Deliver the letter':'Continue']]];
    }
  }
}
