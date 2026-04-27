import { useState } from 'react'
import { Heart, Wind, Droplets, Flame, Brain, Zap, Syringe, Skull, Search, ChevronDown, User, Cat, ShieldCheck, Activity, Thermometer, AlertCircle, Eye, Hand, Waves, ZapOff, Stethoscope } from 'lucide-react'

const HUMAN_PROTOCOLS = [
  { id: 'h1', title: 'CPR Response (Adult)', icon: Heart, steps: ['Check the scene for safety and responsiveness.', 'Call emergency services immediately.', 'Check for breathing and pulse for 10 seconds.', 'Place hands in center of chest.', 'Perform 30 chest compressions (2 inches deep).', 'Compress at 100-120 beats per minute.', 'Give 2 rescue breaths if trained.', 'Allow chest to recoil fully between compressions.', 'Repeat cycles of 30 compressions and 2 breaths.', 'Continue until help arrives or an AED is ready.'] },
  { id: 'h2', title: 'Choking Response', icon: Wind, steps: ['Assess if the person can cough or speak.', 'Encourage them to keep coughing.', 'If they cannot breathe, call for help.', 'Lean the person forward and give 5 back blows.', 'Perform 5 abdominal thrusts (Heimlich).', 'Repeat back blows and thrusts.', 'If person becomes unconscious, start CPR.', 'Look in the mouth for the object during CPR.', 'Do not perform blind finger sweeps.', 'Continue until the object is out or help arrives.'] },
  { id: 'h3', title: 'Severe Bleeding', icon: Droplets, steps: ['Put on gloves or use a barrier if possible.', 'Apply firm, direct pressure with a clean cloth.', 'Do not remove the initial cloth if soaked.', 'Apply more layers of gauze over the first.', 'If bleeding is from a limb, elevate it above heart.', 'Use a pressure bandage to secure the gauze.', 'Check for circulation below the bandage.', 'If bleeding is life-threatening, use a tourniquet.', 'Keep the person warm and still to prevent shock.', 'Monitor for signs of shock until help arrives.'] },
  { id: 'h4', title: 'Major Burns', icon: Flame, steps: ['Move the person away from the heat source.', 'Call emergency services for large or deep burns.', 'Cool the burn with cool running water (20 min).', 'Do not use ice, butter, or ointments.', 'Remove jewelry or tight clothes before swelling.', 'Cover loosely with sterile, non-stick dressing.', 'Prevent hypothermia by keeping the person warm.', 'Do not pop blisters or remove stuck clothing.', 'Elevate the burned area if possible.', 'Monitor for breathing difficulties.'] },
  { id: 'h5', title: 'Stroke Identification', icon: Brain, steps: ['Check for facial drooping (Ask to smile).', 'Check for arm weakness (Ask to raise both).', 'Check for speech difficulty (Simple phrase).', 'If any sign is present, call help immediately.', 'Note the time the symptoms first appeared.', 'Keep the person calm and lying on their side.', 'Do not give the person anything to eat or drink.', 'Loosen any tight clothing around the neck.', 'Monitor breathing and consciousness closely.', 'Prepare to perform CPR if they stop breathing.'] },
  { id: 'h6', title: 'Allergic Reaction', icon: AlertCircle, steps: ['Identify and remove the allergen if possible.', 'Check if the person has an EpiPen.', 'Call emergency services immediately.', 'Help the person administer the auto-injector.', 'Inject into the outer thigh and hold for 10s.', 'Massage the injection site for another 10s.', 'Keep the person lying flat with legs raised.', 'If breathing stops, begin rescue breaths or CPR.', 'Monitor for a secondary reaction after 15 mins.', 'Stay with the person until medical help arrives.'] },
  { id: 'h7', title: 'Seizure Protocol', icon: Activity, steps: ['Clear the area of hard or sharp objects.', 'Help the person to the floor gently.', 'Place something soft under their head.', 'Turn them onto their side to keep airway clear.', 'Loosen tight clothing, especially around the neck.', 'Note the start time and duration of the seizure.', 'Do not put anything in their mouth.', 'Do not restrain their movements.', 'Stay with them until they are fully awake.', 'Seek medical help if seizure lasts >5 mins.'] },
  { id: 'h8', title: 'Bone Fractures', icon: Activity, steps: ['Stop any bleeding with direct pressure.', 'Do not try to realign or push back a bone.', 'Immobilize the area with a splint or sling.', 'Splint the joint above and below the injury.', 'Apply ice packs wrapped in cloth (20 mins).', 'Check for pulse and sensation below the injury.', 'Elevate the limb if it does not cause more pain.', 'Treat for shock by keeping the person warm.', 'Do not give the person food or drink.', 'Seek emergency medical attention.'] },
  { id: 'h9', title: 'Heatstroke (Emergency)', icon: Thermometer, steps: ['Call emergency services immediately.', 'Move the person to a cool, shaded area.', 'Remove excess clothing.', 'Cool the person with a cool bath or shower.', 'Apply ice packs to armpits, groin, and neck.', 'Fan the person while misting with cool water.', 'Cover them with damp sheets.', 'If conscious, offer cool water in small sips.', 'Monitor body temperature if possible.', 'Prepare for CPR if they lose consciousness.'] },
  { id: 'h10', title: 'Heart Attack', icon: Heart, steps: ['Call emergency services immediately.', 'Have the person sit and stay calm.', 'Loosen tight clothing around the neck/waist.', 'Ask if they have nitroglycerin or heart meds.', 'Help them take 325mg of Aspirin if safe.', 'Do not leave the person alone.', 'Do not allow them to walk or exert themselves.', 'Monitor for loss of consciousness.', 'Be ready to perform CPR if they stop breathing.', 'If an AED is available, prepare it for use.'] },
  { id: 'h11', title: 'Poisoning (Ingestion)', icon: Skull, steps: ['Check the scene and the person for safety.', 'Identify the substance and the amount taken.', 'Call Poison Control or emergency services.', 'Do not induce vomiting unless told to do so.', 'If the person is conscious, rinse their mouth.', 'Do not give them anything to drink unless advised.', 'Save the container or label for the doctors.', 'If the person vomits, clear their airway.', 'Monitor for breathing or heart rate changes.', 'Be ready to perform CPR if needed.'] },
  { id: 'h12', title: 'Fainting (Syncope)', icon: Activity, steps: ['Lay the person flat on their back.', 'Elevate their legs 12 inches above heart.', 'Loosen tight clothing (collars, belts).', 'Check for breathing and pulse.', 'If they do not wake in 1 min, call help.', 'Apply a cool, damp cloth to their forehead.', 'Do not splash water on their face.', 'Keep them lying down for at least 10 mins.', 'Help them sit up slowly when they recover.', 'Advise them to seek medical follow-up.'] },
  { id: 'h13', title: 'Snake Bite', icon: Syringe, steps: ['Move away from the snake to prevent more bites.', 'Keep the person calm and still.', 'Call emergency services immediately.', 'Keep the bite area below the level of the heart.', 'Remove jewelry or tight clothes before swelling.', 'Wash the wound with soap and water.', 'Cover the bite with a clean, dry dressing.', 'Do not use a tourniquet or cut the wound.', 'Do not try to suck out the venom.', 'Note the snake\'s appearance (do not catch it).'] },
  { id: 'h14', title: 'Bee/Wasp Sting', icon: Zap, steps: ['Remove the stinger by scraping with a card.', 'Do not use tweezers to pull the stinger.', 'Wash the area with soap and water.', 'Apply a cold pack to reduce swelling (15 mins).', 'Apply hydrocortisone cream to reduce itching.', 'Monitor for signs of a severe allergic reaction.', 'Keep the area elevated if stung on a limb.', 'Take an antihistamine if safe to do so.', 'Avoid scratching the sting area.', 'Seek help if stung many times or in the mouth.'] },
  { id: 'h15', title: 'Diabetic Emergency (Low)', icon: Activity, steps: ['Look for sweating, shakiness, or confusion.', 'Ask if they are diabetic and check for ID.', 'If conscious, give 15-20g of fast-acting sugar.', 'Use fruit juice, soda, or glucose tablets.', 'Wait 15 minutes and re-check symptoms.', 'If symptoms persist, give more sugar.', 'If they lose consciousness, call help immediately.', 'Do not give food/drink to an unconscious person.', 'Place an unconscious person in recovery position.', 'Monitor breathing until medical help arrives.'] },
  { id: 'h16', title: 'Hypothermia', icon: Thermometer, steps: ['Move the person to a warm, dry place.', 'Remove wet clothing gently.', 'Call emergency services if shivering stops.', 'Wrap the person in warm blankets or towels.', 'Cover their head but leave their face open.', 'Apply warm compresses to neck, chest, and groin.', 'Do not apply direct heat or hot water.', 'Provide warm, non-caffeinated drinks if alert.', 'Monitor breathing and pulse closely.', 'Keep the person horizontal and still.'] },
  { id: 'h17', title: 'Drowning Response', icon: Waves, steps: ['Get the person out of the water safely.', 'Check for responsiveness and breathing.', 'If not breathing, call emergency services.', 'Place the person on a firm, flat surface.', 'Open the airway and give 5 rescue breaths.', 'Begin chest compressions (30 compressions).', 'Continue cycles of 30 compressions and 2 breaths.', 'If they vomit, turn them on their side to clear.', 'Use an AED as soon as it arrives.', 'Keep them warm and still once they recover.'] },
  { id: 'h18', title: 'Electric Shock', icon: ZapOff, steps: ['Do not touch the person if they are in contact.', 'Turn off the power source immediately.', 'Call emergency services.', 'If power cannot be cut, use a dry wooden pole.', 'Check for breathing and pulse once safe.', 'Begin CPR if they are not breathing.', 'Treat any minor burns with cool water.', 'Cover major burns with sterile dressing.', 'Monitor for signs of shock.', 'All shock victims must be evaluated by a doctor.'] },
  { id: 'h19', title: 'Head Injury / Concussion', icon: Brain, steps: ['Keep the person still and calm.', 'Call help for loss of consciousness or seizures.', 'Check for bleeding and apply light pressure.', 'Do not move the person if neck injury is suspected.', 'Monitor for vomiting, confusion, or slurred speech.', 'Observe for changes in pupil size.', 'Keep the person awake and talking if possible.', 'Do not give any medications like Aspirin.', 'Apply a cold pack to any swelling.', 'Ensure they are evaluated at a hospital.'] },
  { id: 'h20', title: 'Asthma Attack', icon: Wind, steps: ['Help the person sit upright and stay calm.', 'Ask if they have a rescue inhaler.', 'Help them use the inhaler (usually 2-4 puffs).', 'Loosen any tight clothing.', 'Encourage slow, steady breathing.', 'Wait 5 minutes for the medication to work.', 'If no improvement, give another 4 puffs.', 'Call emergency services if symptoms worsen.', 'Call help if they have trouble speaking.', 'Stay with them until breathing returns to normal.'] }
]

const PET_PROTOCOLS = [
  { id: 'p1', title: 'Pet CPR', icon: Heart, steps: ['Check for a pulse and breathing.', 'Lay the pet on their right side.', 'Check the airway for obstructions.', 'Perform 30 chest compressions.', 'Compress 1/3 to 1/2 of the chest width.', 'Compress at 100-120 beats per minute.', 'Close the pet\'s mouth and breathe into nose.', 'Give 2 breaths for every 30 compressions.', 'Check for a pulse every 2 minutes.', 'Continue until the pet breathes or help arrives.'] },
  { id: 'p2', title: 'Pet Poisoning', icon: Skull, steps: ['Identify the poison and save the packaging.', 'Call an emergency vet or poison control.', 'Do not induce vomiting unless told to do so.', 'If the poison is on skin, wash with mild soap.', 'Rinse eyes with water if poison is in them.', 'Keep the pet calm and warm.', 'Monitor for vomiting, diarrhea, or seizures.', 'Take the pet to the vet immediately.', 'Bring the poison container with you.', 'Observe for signs of shock or collapse.'] },
  { id: 'p3', title: 'Pet Choking', icon: Wind, steps: ['Carefully open the mouth to look for objects.', 'Do not put fingers deep in the throat.', 'Try to remove the object with pliers if visible.', 'Perform the modified Heimlich for large dogs.', 'Place paws on ribs and push upward/forward.', 'For small pets, hold them upside down.', 'Apply firm pats to the back.', 'If unconscious, check airway and start CPR.', 'Go to the vet even if the object is removed.', 'Monitor for difficulty breathing or blue gums.'] },
  { id: 'p4', title: 'Pet Heatstroke', icon: Thermometer, steps: ['Move the pet to a cool, shaded area.', 'Apply cool (not cold) water to paws and ears.', 'Mist the pet with water and use a fan.', 'Do not use ice or very cold water.', 'Offer small amounts of water to drink.', 'Do not force the pet to drink.', 'Monitor rectal temperature if possible.', 'Stop cooling once temp reaches 103°F (39°C).', 'Wrap in a damp towel for transport.', 'Seek immediate veterinary attention.'] },
  { id: 'p5', title: 'Pet Severe Bleeding', icon: Droplets, steps: ['Apply direct pressure with a clean cloth.', 'Use a bandage to secure the cloth.', 'Elevate the wound if possible.', 'Use a muzzle if the pet is in pain (to prevent biting).', 'Do not remove the cloth if it soaks through.', 'Add more layers of cloth on top.', 'Check the bandage tightness (not too tight).', 'Apply a pressure wrap for limb wounds.', 'Monitor for pale gums or rapid pulse.', 'Transport the pet to the vet immediately.'] },
  { id: 'p6', title: 'Pet Seizures', icon: Activity, steps: ['Clear the area of furniture or stairs.', 'Do not put anything in the pet\'s mouth.', 'Keep your hands away from their mouth.', 'Gently time the seizure from start to finish.', 'Speak softly to the pet to calm them.', 'Darken the room to reduce stimulation.', 'Place a cool cloth on their paws.', 'Call the vet if the seizure lasts >2 mins.', 'Monitor for a "post-ictal" phase (confusion).', 'Record the seizure details for the vet.'] },
  { id: 'p7', title: 'Pet Fractures', icon: Activity, steps: ['Keep the pet as still as possible.', 'Muzzle the pet if necessary for safety.', 'Do not try to reset the bone.', 'Apply a temporary splint if the pet allows.', 'Use a board or blanket as a stretcher.', 'Support the injured limb during transport.', 'Apply a cold pack to reduce swelling.', 'Control any bleeding with light pressure.', 'Keep the pet warm to prevent shock.', 'Go to the emergency vet immediately.'] },
  { id: 'p8', title: 'Pet Snake Bite', icon: Syringe, steps: ['Identify the snake if safe to do so.', 'Keep the pet extremely still and calm.', 'Keep the bite area below the heart.', 'Do not cut the wound or suck out venom.', 'Do not apply a tourniquet.', 'Wash the wound with water if possible.', 'Limit the pet\'s movement (carry them).', 'Remove collars if the bite is on the head/neck.', 'Monitor for rapid swelling or weakness.', 'Seek veterinary antivenom immediately.'] },
  { id: 'p9', title: 'Pet Bee/Insect Stings', icon: Zap, steps: ['Identify the sting site and look for a stinger.', 'Scrape the stinger away with a credit card.', 'Apply a paste of baking soda and water.', 'Apply an ice pack to reduce swelling.', 'Monitor for facial swelling or hives.', 'Check for difficulty breathing (Emergency).', 'Ask a vet about giving Benadryl (Diphenhydramine).', 'Prevent the pet from scratching the site.', 'Offer ice cubes for mouth/throat stings.', 'Seek help if symptoms worsen or multiple stings.'] },
  { id: 'p10', title: 'Antifreeze Poisoning (Pet)', icon: Skull, steps: ['Look for "drunken" behavior or wobbling.', 'Check for excessive thirst or urination.', 'Call the vet immediately (This is time-critical).', 'Identify the brand of antifreeze if possible.', 'Do not wait for symptoms to worsen.', 'Keep the pet warm and calm.', 'Prevent them from grooming themselves.', 'Watch for vomiting or seizures.', 'Bring a sample of the vomit if possible.', 'Prepare for an overnight stay at the vet.'] },
  { id: 'p11', title: 'Chocolate Toxicity (Pet)', icon: Skull, steps: ['Identify the type of chocolate (Dark is worse).', 'Estimate the amount consumed.', 'Call the vet or pet poison control.', 'Note the pet\'s weight for the doctor.', 'Watch for hyperactivity or restlessness.', 'Monitor for vomiting and increased heart rate.', 'Be alert for tremors or seizures.', 'Do not induce vomiting unless instructed.', 'Keep the pet away from more chocolate.', 'Seek immediate treatment for dark/baking chocolate.'] },
  { id: 'p12', title: 'Pet Bloat (GDV)', icon: Activity, steps: ['Look for a distended or hard abdomen.', 'Watch for unproductive retching (trying to vomit).', 'Check for excessive drooling or restlessness.', 'Observe for pale gums or rapid breathing.', 'This is a life-threatening emergency.', 'Transport to the vet immediately.', 'Do not give any food, water, or medicine.', 'Drive carefully but quickly.', 'Call the vet while on the way.', 'Keep the pet as calm as possible.'] },
  { id: 'p13', title: 'Pet Eye Injuries', icon: Eye, steps: ['Prevent the pet from rubbing their eye.', 'Use an E-collar (cone) if available.', 'Check for redness, squinting, or discharge.', 'Flush the eye gently with saline solution.', 'Do not use human eye drops or medications.', 'Do not try to remove a stuck object.', 'Cover the eye with a damp, clean cloth.', 'Keep the pet in a dim or dark room.', 'Watch for signs of pain (pawing at face).', 'Seek veterinary care immediately.'] },
  { id: 'p14', title: 'Pet Paw Injuries', icon: Hand, steps: ['Examine the paw for cuts, thorns, or glass.', 'Clean the area with mild soap and water.', 'Use tweezers to remove small, visible thorns.', 'Apply pressure to stop any bleeding.', 'Apply a small amount of pet-safe antiseptic.', 'Wrap loosely with a clean bandage.', 'Check the bandage for swelling or redness.', 'Keep the paw dry and clean.', 'Prevent the pet from licking the wound.', 'See a vet if it\'s deep or looks infected.'] },
  { id: 'p15', title: 'Pet Hypothermia', icon: Thermometer, steps: ['Move the pet to a warm environment.', 'Dry them off thoroughly if they are wet.', 'Wrap them in warm blankets (warm from dryer).', 'Place warm water bottles wrapped in towels near them.', 'Monitor their rectal temperature.', 'Do not use heating pads directly on skin.', 'Encourage them to move if they are alert.', 'Offer warm (not hot) broth or water.', 'Monitor for shivering or lethargy.', 'Seek vet care if temp is below 98°F (36.7°C).'] },
  { id: 'p16', title: 'Pet Drowning', icon: Waves, steps: ['Safely remove the pet from the water.', 'Hold small pets by hind legs for 20s to drain.', 'For large pets, lay them with head lower than tail.', 'Check for breathing and a heartbeat.', 'Clear the mouth of any debris or water.', 'Perform 5 rescue breaths into the nose.', 'Begin chest compressions if no pulse.', 'Keep the pet warm with blankets.', 'Transport to a vet even if they seem fine.', 'Watch for secondary drowning (lung fluid) later.'] },
  { id: 'p17', title: 'Pet Electric Shock', icon: ZapOff, steps: ['Do not touch the pet until power is off.', 'Unplug the cord or turn off the breaker.', 'Check the mouth for burns (common from chewing).', 'Check for breathing and a heartbeat.', 'Start CPR if the pet is not breathing.', 'Treat any visible burns with cool water.', 'Cover burns with a clean, dry cloth.', 'Monitor for difficulty breathing (fluid in lungs).', 'Keep the pet calm and warm.', 'Seek immediate veterinary evaluation.'] },
  { id: 'p18', title: 'Insect Bites (Pet)', icon: Zap, steps: ['Identify the insect if possible (Spider, Tick).', 'Wash the bite area with soap and water.', 'Apply a cold compress to reduce swelling.', 'Prevent the pet from licking or biting the site.', 'Monitor for hives or facial swelling.', 'Watch for vomiting or extreme lethargy.', 'If a tick is found, remove it with tweezers.', 'Pull the tick straight out from the head.', 'Save the tick in a jar for identification.', 'Seek vet care for any rapid swelling.'] },
  { id: 'p19', title: 'Puncture Wounds (Pet)', icon: Syringe, steps: ['Check the depth and location of the wound.', 'Muzzle the pet if they are in severe pain.', 'Clip the fur around the wound if possible.', 'Clean with diluted Betadine or saline.', 'Do not use hydrogen peroxide on deep wounds.', 'Check for "pockets" under the skin (bite wounds).', 'Cover with a clean bandage for transport.', 'Watch for swelling, heat, or discharge.', 'Monitor for signs of systemic infection (fever).', 'See a vet for antibiotics and cleaning.'] },
  { id: 'p20', title: 'Pet Dehydration', icon: Thermometer, steps: ['Check for "tacky" or dry gums.', 'Perform a skin tent test (scruff of neck).', 'Check for sunken eyes or lethargy.', 'Offer small amounts of water frequently.', 'Add low-sodium broth to their water.', 'Use an ice cube for them to lick.', 'Move them to a cool, quiet place.', 'Do not let them gulp large amounts at once.', 'Monitor for vomiting or refusal to drink.', 'Seek vet care for IV fluids if severe.'] }
]

export default function FirstAid() {
  const [mode, setMode] = useState('human')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState(null)

  const protocols = mode === 'human' ? HUMAN_PROTOCOLS : PET_PROTOCOLS
  const filtered = protocols.filter(p => p.title.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="reveal">
      <header className="page-header">
        <h1>Offline First Aid</h1>
        <p className="page-description">40+ emergency protocols with 400+ specific life-saving steps. Accessible anywhere, anytime.</p>
      </header>

      <div className="success-box slide-up stagger-1" style={{ marginBottom: '32px' }}>
        <ShieldCheck size={24} />
        <div>
          <div style={{ fontWeight: 700 }}>Comprehensive Offline Database</div>
          <div style={{ fontSize: '14px', opacity: 0.9 }}>Every protocol here includes 10 detailed steps to guide you through any medical crisis.</div>
        </div>
      </div>

      <div className="mode-selector slide-up stagger-2" style={{ marginBottom: '32px' }}>
        <button className={`mode-btn ${mode === 'human' ? 'active' : ''}`} onClick={() => setMode('human')}>
          <User size={32} />
          <span>Human Mode</span>
        </button>
        <button className={`mode-btn ${mode === 'pet' ? 'active' : ''}`} onClick={() => setMode('pet')}>
          <Cat size={32} />
          <span>Pet Mode</span>
        </button>
      </div>

      <div className="form-group slide-up stagger-3" style={{ marginBottom: '32px' }}>
        <div style={{ position: 'relative' }}>
          <Search size={20} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted)' }} />
          <input 
            className="form-input" 
            style={{ paddingLeft: '48px' }}
            placeholder="Search 40+ protocols..." 
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="slide-up stagger-3" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {filtered.length > 0 ? filtered.map((p, i) => (
          <div key={p.id} className="accordion">
            <div 
              className="accordion-header" 
              onClick={() => setOpenId(openId === p.id ? null : p.id)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <p.icon size={24} color="var(--accent)" />
                <span>{p.title}</span>
              </div>
              <ChevronDown 
                size={20} 
                style={{ transform: openId === p.id ? 'rotate(180deg)' : 'none', transition: 'var(--transition)' }} 
              />
            </div>
            {openId === p.id && (
              <div className="accordion-body">
                <ol>
                  {p.steps.map((s, si) => (
                    <li key={si} style={{ marginBottom: '8px' }}>{s}</li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )) : (
          <div style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
            No protocols found matching your search.
          </div>
        )}
      </div>
    </div>
  )
}
