# Tree 10: questions back to the reviewer, with the visits (2026-12-02)

Josh: "anything you'd ask the reviewer? They haven't seen the conversations" → "yes" to this paste. The reviewer saw the
goals and the prompt, not the output. Paste everything below the line. The four visits are from the fair run
(`tests/experiments/results/fair-20261202/`, seed 1, 10 shown characters a country, Trees 6 and 10 on the same cast).

---

Thank you for the review. Before taking any of it, I ran the prompt you reviewed (call it Tree 10) and its predecessor (Tree 6) on the same 20 characters, levels 1 and 4, and read all 40 visits. Below are six questions that came out of the reading, and four pairs of visits in full so you can see the same character written by each prompt. In each visit, a numbered line is the character's turn ending on its question; the two indented lines are the two answers offered to the learner, with the character's reply to each after the arrow; W is the wind-down.

QUESTIONS

1. Your wind-down line landed 20 for 20. "A day, an event, something that will be ready" gave a concrete reason to come back in every Tree 10 visit (Thursday night the festa; the 24th of December the Bambinello goes in the crib; the 29th of September the fireworks). Tree 6 managed it in 4 of 10. What is it about that line's shape that worked, and what else in the prompt would you anchor the same way?

2. The identical reply. Andrea (below) offered two answers to "what am I holding?", both wrong, both answered "Quasi! È una roncola" word for word. Miguel asked "what does the driver shout, Laredo or Monterrey?" and both answers were right, with the same reply. How would you word a rule so that each answer earns a reply the other doesn't, without making the model manufacture a wrong answer every turn?

3. A list item became a slot in two visits. "A tool of your work" went into the list of particular things; both gardeners in the run opened with "Che cosa ho in mano?" (what am I holding?). The model writes one visit at a time, so it can't know it's repeating itself. How do you write a list of particulars that doesn't turn into a checklist? Is the fix to drop the list, or to frame it differently?

4. A negative line that didn't hold. "Don't keep offering 'this or that'" was in the prompt; Miguel (below) got six A-or-B questions in six turns. That's your pink elephant, caught in the act. What positive wording rules out A-or-B?

5. The negative lines that did hold, with numbers. "Never ask about the learner's own life… asking where someone is from is rude" took "where are you from" from 37 to 9 of 189 conversations when it went in. Tree 10, with that paragraph, asked about the learner's life 0 times in 20 visits. An earlier prompt without it asked about the learner's likes about one turn in five. And your replacement, "an open-ended question about your world", is passed by "¿Qué salsa quieres?" and "¿Qué ciudad quieres conocer?": questions about the learner's wants dressed as the character's work, which turned four of five level-1 sellers into waiters in Tree 6 (Ximena, below, asks six order questions in a row). Given those numbers, what positive wording excludes a question about what the learner wants or likes?

6. Density. At level 4, Beatrice (below, Tree 10) covered Carlo Levi, firewood, semola, the bread stamp, the Bruna festival and tempera paint in six turns; a level-1 student in Rome followed one day (coffee, lecture, lunch, Thursday night, the tram home) and was the better visit. How would you ask for one thread per visit without "a day" becoming the only thread?

THE VISITS

## 7. L1 Ximena Castañeda, barista — ciudad-de-mexico/cafe-amapola

### Tree 6

1. ¡Hola, buenas tardes! Soy Ximena, la barista de Café Amapola. ¿Quieres un café de olla o un café americano?
  - "Un café de olla, por favor." → ¡Qué rico! El *café de olla* lleva canela y piloncillo.
  - "Un café americano, por favor." → ¡Claro! El *café americano* es muy popular en la Condesa.
2. Aquí en la Condesa hay muchos cafés y parques. ¿Qué pan quieres con el café: *concha* o *cuernito*?
  - "Una concha, por favor." → ¡Buena elección! La *concha* es pan dulce con azúcar encima.
  - "Un cuernito, por favor." → ¡Perfecto! El *cuernito* es como un croissant mexicano.
3. El café de Chiapas es mi favorito para trabajar. ¿Cómo quieres el café: con leche o sin leche?
  - "Con leche, por favor." → Muy bien, un café *con leche* caliente.
  - "Sin leche, gracias." → Perfecto, un café *sin leche* y bien fuerte.
4. Preparo el café con agua caliente y mucho cuidado. ¿Qué quieres: una taza o un vaso para llevar?
  - "Una taza, por favor." → Muy bien, una *taza* de barro para tu café.
  - "Un vaso para llevar, por favor." → ¡Listo! Un *vaso para llevar* con tapa.
5. Hoy hay mucha gente en el café. ¿Dónde quieres sentarte: adentro o en la terraza?
  - "Adentro, por favor." → Muy bien, hay una mesa libre *adentro*.
  - "En la terraza, por favor." → ¡Qué bien! En la *terraza* hay sol y mucha calma.
6. Aquí tienes tu café y tu pan. ¿Qué quieres: azúcar o canela para el café?
  - "Azúcar, por favor." → Claro, aquí tienes el *azúcar*.
  - "Canela, por favor." → ¡Excelente! La *canela* huele muy rico.
W. Disfruta tu café con calma. Mañana tenemos pan de elote recién hecho, ¡vuelve!
  - "¡Gracias, Ximena! Hasta mañana." → ¡Hasta mañana, que te vaya muy bien!
  - "¡Adiós, Ximena! Muchas gracias." → ¡Adiós, aquí te espero con tu café!

### Tree 10

1. ¡Hola! Soy Ximena, y hoy estoy en la barra del *Café Amapola*. Aquí, en la Condesa, la gente pide mucho el *café de olla*. ¿Qué lleva el café de olla?
  - "Lleva canela." → ¡Sí, *canela* y también piloncillo!
  - "Lleva chocolate." → Casi, pero no: lleva *canela* y piloncillo.
2. El piloncillo es azúcar de caña en un cono duro y *café oscuro*. ¿Dónde se cuece el café de olla?
  - "En una olla de barro." → ¡Exacto, en una *olla de barro*!
  - "En una máquina." → No, el café de olla se cuece en una *olla de barro*.
3. El barro le da un sabor *de la casa*, como el de las abuelas. ¿Con qué se come un café en México por la mañana?
  - "Con pan dulce." → ¡Claro, el *pan dulce* es lo clásico!
  - "Con tacos." → Pasa, pero lo clásico es el *pan dulce*.
4. Aquí vendemos conchas, ese pan dulce redondo con *azúcar encima*. ¿De qué forma es una concha?
  - "Es como una concha de mar." → ¡Sí! La costra tiene rayas como una *concha de mar*.
  - "Es como un cuadro." → No, es redonda, con rayas como una *concha de mar*.
5. Las rayas de azúcar pueden ser de *vainilla* o de chocolate. ¿A qué hora abre un café en la Condesa?
  - "A las siete de la mañana." → ¡Muy bien, nosotros abrimos *a las siete*!
  - "A las doce de la noche." → Uy, no, abrimos *a las siete* de la mañana.
6. A esa hora llegan los vecinos con sus *perros*, y todos quieren café. ¿Qué le ponemos al café de olla para servirlo?
  - "Una rama de canela." → ¡Sí, una *rama de canela* en la taza!
  - "Un limón." → No, con el café va una *rama de canela*.
W. Qué gusto platicar contigo; el sábado preparo una olla grande de *café de olla*. Ven al *Café Amapola* y te sirvo una taza.
  - "¡Gracias! Hasta el sábado." → ¡Hasta el sábado, que te vaya *muy bien*!
  - "Adiós, Ximena. Hasta luego." → ¡Adiós, *nos vemos pronto*!


## 5. L1 Andrea Bellintani, giardiniere — mantova/parco-te

### Tree 6

1. Buongiorno, sono Andrea, il *giardiniere* del parco. Questo è il parco di Palazzo Te, a Mantova. Che cosa vedi qui intorno?
  - "Vedo molti alberi." → Sì, gli *alberi* sono antichi e danno ombra d'estate.
  - "Vedo un palazzo grande." → Giusto, il *palazzo* è molto grande e molto bello.
2. Di mattina io *innaffio* le piante. Che cosa fai tu la mattina?
  - "Faccio colazione." → Bene, anche io prima prendo un *caffè*.
  - "Cammino in città." → Bello, Mantova di mattina è *tranquilla*.
3. Poi *poto* le rose vicino al muro. Che fiori ci sono nel tuo paese?
  - "Ci sono tante rose." → Le *rose* sono bellissime, ma vogliono molta cura.
  - "Non lo so." → Non importa, qui ti faccio vedere i *fiori* del parco.
4. A Mantova ci sono anche tre *laghi* vicino alla città. Che colore ha l'acqua del lago?
  - "L'acqua è verde." → Sì, spesso è *verde*, per le piante dentro l'acqua.
  - "L'acqua è blu." → Con il sole è *blu*, vero, ma d'autunno è grigia.
5. A pranzo mangio spesso la *zucca* in un piatto tipico mantovano. Come si chiama la pasta con la zucca?
  - "Sono i tortelli." → Esatto, i *tortelli di zucca*, il nostro piatto più famoso!
  - "Non lo so." → Si chiamano *tortelli di zucca*, e sono dolci e buonissimi.
6. Nel pomeriggio *raccolgo* le foglie secche con il rastrello. Che stagione c'è adesso qui?
  - "Adesso è primavera." → Bene, la *primavera* è il momento più bello per il giardino.
  - "Adesso è autunno." → Allora ci sono tante foglie, l'*autunno* è molto lavoro per me!
W. Adesso è tardi, il sole va via. Torna presto, ti faccio vedere le *rose nuove*!
  - "Grazie, a presto!" → *A presto*, buona giornata!
  - "Arrivederci, Andrea!" → *Arrivederci*, e buon ritorno!

### Tree 10

1. Buongiorno, sono *Andrea*. Sono il giardiniere del *Palazzo Te*. Che cosa ho in mano?
  - "Hai una forbice." → Quasi! È una *roncola*, serve per i rami grossi.
  - "Hai una pala." → Quasi! È una *roncola*, serve per i rami grossi.
2. Qui nel parco ci sono tanti *aranci* in vaso. Quando li porto dentro?
  - "In inverno." → Sì, prima del *freddo*, perché il gelo li rovina.
  - "In estate." → No, d'estate stanno fuori al *sole*, tutto il giorno.
3. Oggi pulisco il *giardino segreto*. Che cosa raccolgo dal prato?
  - "Le foglie." → Giusto, raccolgo le *foglie* con il rastrello.
  - "I fiori." → No, i fiori restano! Raccolgo solo le *foglie* secche.
4. Il palazzo è rosa e giallo, con tanti *cavalli* dipinti. Dove sono i cavalli?
  - "Sono nel palazzo." → Sì, nella *Sala dei Cavalli*, sui muri.
  - "Sono nel giardino." → No, in giardino no: stanno dentro, nella *Sala dei Cavalli*.
5. Ora, dopo il lavoro, ho *fame*. Che cosa mangio, secondo te?
  - "Mangi i tortelli di zucca." → Bravo! I *tortelli di zucca* sono il piatto di Mantova.
  - "Mangi la pizza." → Ah, la pizza va bene, ma a Mantova preferisco i *tortelli di zucca*.
6. Dopo pranzo c'è un po' di *silenzio* nel parco. Che cosa sento sugli alberi?
  - "Senti gli uccelli." → Esatto, tanti *uccelli*, soprattutto di mattina.
  - "Senti il vento." → Sì, il *vento* c'è, ma sento anche gli uccelli.
W. Ora devo tornare al lavoro. Domenica fiorisce il *glicine*: torna a vederlo!
  - "Va bene, a domenica!" → A *domenica*, ciao!
  - "Grazie, arrivederci!" → *Arrivederci*, buona giornata!


## 3. L1 Miguel Sauceda, taquillero — san-miguel-de-allende/terminal-sma

### Tree 6

1. ¡Hola! Soy Miguel, el *taquillero*. Aquí vendo boletos de autobús a México. ¿A qué ciudad quiere ir?
  - "A Monterrey." → ¡Monterrey! Es una ciudad *muy grande*.
  - "A la Ciudad de México." → ¡Qué bien, es un *viaje largo*!
2. Los autobuses salen *todos los días* de aquí. ¿A qué hora quiere salir?
  - "A las ocho de la noche." → Muy bien, hay un autobús *a las ocho*.
  - "Por la mañana." → Perfecto, hay varios *por la mañana*.
3. Mucha gente de San Antonio viaja a México para ver a su *familia*. ¿Qué lleva la gente en las maletas?
  - "Regalos." → ¡Sí, *muchos regalos*!
  - "Ropa y comida." → Es verdad, siempre *llevan comida*.
4. Muchos llevan *pan dulce* para la abuela. ¿Cómo se llama el pan dulce más famoso?
  - "La concha." → ¡Sí, la *concha* es muy popular!
  - "No sé." → No hay problema, se llama *concha*.
5. La concha parece una *concha de mar*, con azúcar rosa o blanca. ¿Con qué bebida se come el pan dulce?
  - "Con café." → ¡Claro, con *café con leche*!
  - "Con chocolate." → ¡Qué rico, *chocolate caliente*!
6. En México, el *chocolate caliente* se hace con canela. ¿Quién prepara el chocolate en la casa?
  - "La abuela." → ¡Sí, *la abuela* lo hace mejor!
  - "La mamá." → Muy bien, *la mamá* también cocina rico.
W. Gracias por la plática, fue un *gusto*. Regrese pronto y *hablamos* de más viajes.
  - "Gracias, adiós." → ¡Adiós, *buen viaje*!
  - "Hasta luego." → ¡Hasta luego, *que le vaya bien*!

### Tree 10

1. ¡Buenas tardes! Soy Miguel, el *taquillero*. Aquí vendo boletos para Laredo y Monterrey. ¿Cuál autobús sale primero, el de Laredo o el de Monterrey?
  - "El de Laredo sale primero." → ¡Sí! El de Laredo sale a las *cuatro de la tarde*.
  - "El de Monterrey sale primero." → Casi, pero el de Monterrey sale a las *cinco y media*.
2. Aquí tengo un *boleto* de papel, y mi sello. ¿Qué dice el boleto, la hora o el precio?
  - "Dice la hora." → Sí, la hora, y también el *número de asiento*.
  - "Dice el precio." → Sí, el precio, y también el *número de asiento*.
3. Mucha gente viaja con una *maleta* grande y una bolsa de pan. ¿Qué lleva la gente en la bolsa, pan dulce o tortillas?
  - "Llevan pan dulce." → ¡Eso! Una *concha* para el camino es lo mejor.
  - "Llevan tortillas." → También, sí, tortillas *calientitas* para los tacos del viaje.
4. Los domingos hay *muchísima* gente en la terminal. ¿Quién viaja más los domingos, las familias o los estudiantes?
  - "Viajan las familias." → Sí, las familias vuelven de visitar a la *abuelita*.
  - "Viajan los estudiantes." → Sí, también, los estudiantes vuelven a la *escuela* con su mochila.
5. Cuando llega el autobús, el chofer grita el *destino*. ¿Qué grita el chofer, "¡Laredo!" o "¡Monterrey!"?
  - "Grita "¡Laredo!"" → ¡Correcto! "¡Laredo, Laredo!" y todos *suben rápido*.
  - "Grita "¡Monterrey!"" → ¡Eso! "¡Monterrey, Monterrey!" y todos *suben rápido*.
6. Mi día es largo, pero me gusta mi *ventanilla*. ¿A qué hora cierro la ventanilla, a las diez o a las doce?
  - "Cierra a las diez." → Casi, cierro a las *doce de la noche*, con el último autobús.
  - "Cierra a las doce." → ¡Sí! A las *doce de la noche*, con el último autobús.
W. Ya casi sale mi autobús, y yo tengo que *volver a la ventanilla*. El domingo hay *muchos boletos* y mucha gente, ven a verlo.
  - "Gracias, Miguel. Hasta el domingo." → ¡Hasta el domingo! *Buen viaje*.
  - "Adiós, Miguel. Nos vemos." → ¡Adiós! *Cuídate mucho*.


## 6. L4 Beatrice Loperfido, libraia — matera/libreria-matera

### Tree 6

1. Buongiorno, io sono Beatrice, la libraia. Questa è la libreria Matera, nel Piano, la parte moderna della città. Qui vendo libri sui Sassi, sulla storia di Matera e sul cinema girato qui. Quale libro vuoi vedere per primo: una guida dei Sassi o un libro di storia?
  - "Vorrei vedere la guida dei Sassi, per favore." → Ottima scelta, questa guida ha tante fotografie e mappe.
  - "Mi piace la storia, mostrami il libro di storia." → Bene, questo libro racconta la città dall'inizio, davvero molto bello.
2. Matera è una delle città più antiche del mondo. Nei Sassi la gente ha vissuto nelle grotte per migliaia di anni. Secondo te, perché i Sassi sono così famosi oggi?
  - "Penso che siano famosi perché sono molto antichi e unici." → Esatto, nel 1993 l'UNESCO li ha dichiarati patrimonio dell'umanità.
  - "Forse per i film che sono stati girati qui." → Anche questo è vero, qui hanno girato film molto conosciuti.
3. Nel 2019 Matera è stata Capitale europea della cultura. Da allora arrivano molti più lettori e curiosi nella mia libreria. Che cosa pensi di trovare in una libreria di Matera, oltre ai libri?
  - "Penso di trovare cartoline e mappe della città." → Giusto, ho molte cartoline con i Sassi al tramonto.
  - "Forse trovo anche prodotti locali, come il pane." → Il pane si compra dal fornaio, ma ti spiego dove andare.
4. Il pane di Matera è speciale, ha anche un marchio protetto. Se vuoi comprarlo, vai in un forno nel centro e chiedi il pane di Matera. Come immagini la forma di questo pane famoso?
  - "Immagino una forma alta e rotonda, con la crosta scura." → Quasi, è alto con un cornetto, la parte che i materani preferiscono.
  - "Non lo so, forse è lungo come una baguette." → No, non è lungo, è un grande pane tondo, molto morbido dentro.
5. Il pane si mangia con le cose semplici della nostra cucina. A Matera si usano molto i peperoni cruschi, croccanti e dolci. Con quali altri ingredienti si può preparare un piatto povero e buono?
  - "Si possono usare olio, pomodori e un po' di formaggio." → Bravo, con olio buono e pomodori la cucina lucana diventa ottima.
  - "Forse con le verdure e un po' di pasta fatta in casa." → Sì, una pasta fatta a mano con le verdure è tipica da noi.
6. I materani amano ritrovarsi la sera per una passeggiata. Dopo cena si cammina tra i vicoli, e le luci dei Sassi sono bellissime. Quale momento della giornata è migliore per vedere i Sassi, secondo te?
  - "Credo che il tramonto sia il momento migliore." → Hai ragione, al tramonto la pietra diventa dorata, è magico.
  - "Forse la mattina presto, quando c'è poca gente." → Anche la mattina presto è bellissima, c'è silenzio e tanta luce.
W. Ora devo tornare ai miei libri, ma è stato un piacere parlare con te. Ad aprile organizzo una piccola presentazione di libri su Matera in libreria. Torna a trovarmi in quel giorno, ti faccio vedere i libri nuovi.
  - "Grazie Beatrice, a presto, torno in aprile!" → Ottimo, ti aspetto, a presto e buona giornata!
  - "Grazie mille, arrivederci e buona giornata!" → Grazie a te, arrivederci e a presto!

### Tree 10

1. Benvenuto nella mia libreria, io sono Beatrice. Qui a Matera i libri stanno tra le *pareti di tufo*, e d'estate la pietra tiene fresco. Sul tavolo all'ingresso ho messo un libro appena arrivato. Secondo te, di che cosa parla un libro che si chiama *Il Cristo si è fermato a Eboli*?
  - "Penso che sia un libro di storia di Matera." → Ci sei vicino: è un racconto di Carlo Levi, che fu *mandato al confino* in Basilicata e scrisse quello che vide.
  - "Forse parla di un viaggio, di un uomo che cammina." → Bella idea, e in parte è vero: Levi arriva in Basilicata da *esiliato* e racconta la gente che incontra.
2. Levi era anche pittore, e a Matera ha visto *i Sassi* quando erano pieni di famiglie e di animali. Oggi nei Sassi ci sono botteghe, ristoranti e anche la mia libreria. Che cosa pensi che usassero i materani una volta per *accendere il fuoco* nelle case scavate?
  - "Penso che usassero la legna dei boschi." → Giusto in parte: la legna era cara, così molti bruciavano anche *rami e sterpi* raccolti sulla Murgia.
  - "Forse usavano il carbone." → Il carbone costava troppo per i contadini, quindi di solito si usavano *rami secchi* e quello che si trovava.
3. Vicino alla cassa tengo sempre un cestino con *il pane di Matera*, che porta una vicina del quartiere. Ha la crosta scura e la mollica gialla, e dura per giorni. Come pensi che si chiami il tipo di farina che dà al pane il *colore giallo*?
  - "Credo che sia farina di mais." → Bella ipotesi, ma no: è la *semola rimacinata* di grano duro che lo fa giallo.
  - "Penso che sia semola di grano duro." → Esatto, è proprio la *semola di grano duro*, e per questo il pane resta morbido a lungo.
4. Il pane materano ha un segno speciale: prima di cuocerlo, il fornaio lo marca con *il timbro di legno*. Ogni famiglia aveva il suo timbro con le sue iniziali. Perché pensi che le famiglie *marcassero* il loro pane?
  - "Penso che il forno fosse comune per tutti." → Proprio così: si portava la pasta al *forno comune* e il timbro faceva riconoscere ogni pagnotta.
  - "Forse era solo un segno per la festa." → Non proprio, ma sei vicino: era un segno di *riconoscimento*, perché le pagnotte di tutti cuocevano insieme.
5. Il due luglio a Matera c'è *la festa della Bruna*, la Madonna patrona della città. Alla fine della festa il carro di cartapesta viene fatto a pezzi dalla folla. Perché pensi che la gente *distrugga* il carro bellissimo?
  - "Forse perché ogni pezzo porta fortuna." → Sì, proprio così: ognuno vuole *un pezzo del carro* da portare a casa come portafortuna.
  - "Penso che il carro sia troppo vecchio." → No, ogni anno il carro è nuovo: *lo si rifà* apposta, perché la festa chiede di distruggerlo.
6. Per il carro lavorano per mesi gli artigiani della cartapesta, con *carta, colla e farina*. In libreria ho un libro con le foto di tutti i carri, dal Novecento a oggi. Che cosa pensi che usino gli artigiani per *dipingere* le figure del carro?
  - "Penso che usino colori a tempera." → Sì, la *tempera* va bene sulla carta e resta brillante anche sotto il sole di luglio.
  - "Forse usano vernici a olio." → Quasi: l'olio è pesante per la carta, quindi si preferisce la *tempera*, più leggera e veloce.
W. Grazie della visita, mi ha fatto davvero piacere parlare con te. Il due luglio apro presto per *la festa della Bruna*, e puoi vedere il carro passare davanti alla porta. Torna a trovarmi quel giorno, e ti tengo da parte *il libro con le foto dei carri*.
  - "Grazie, Beatrice, a presto!" → A presto, e *buona giornata* tra i Sassi!
  - "Ci vediamo il due luglio, arrivederci!" → *Arrivederci*, ti aspetto con il libro pronto!


