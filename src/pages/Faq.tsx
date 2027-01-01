import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router';

// ── Content ───────────────────────────────────────────────────────────────────
// Sections and questions, in display order. Each `id` becomes the URL anchor
// (/faq#frog-ids), so keep them stable once published.

interface FaqItem {
  id:       string;
  question: string;
  answer:   ReactNode;
}

interface FaqSection {
  id:    string;
  title: string;
  items: FaqItem[];
}

const FAQ: FaqSection[] = [
  {
    id: 'about-the-site',
    title: 'About the Site',
    items: [
      {
        id: 'what-is',
        question: 'What is this site for?',
        answer: <p>This is a community-sourced database of information for the mobile 
          game <a href="https://nimblebit.com" target="_blank" rel="noopener noreferrer">Pocket Frogs</a>. 
          This includes values, set information, and other notable data points for players who are looking to optimize 
          or expand their play beyond a casual user.</p>,
      },
      {
        id: 'data-source',
        question: 'Where does the data come from?',
        answer: <p>Users previously contributed frog values to a Google Spreadsheet I created that was open for public editing. 
          That data has been moved here and mechanisms have been introduced to continue collecting that data from users. 
          The site has also been expanded to collect more data types that are taken directly from sources other than app users.</p>,
      },
      {
        id: 'use-data',
        question: 'Can I download the data?',
        answer: <p>Yes, the <Link to="/download">Download</Link> page has downloads of database components as Comma Separated Values (CSV) files. 
        Additional methods, formats, and data types may be added in the future as the site build continues.</p>
      },
      {
        id: 'google-sheet',
        question: 'What will happen to the Google Sheet?',
        answer: <p>The Google Sheet is still live, though only the Tool pages are available for use/public editing. 
          Moving forward, the plan is to make the sheet fully read-only at the next major app update and start a timer to make the
          sheet private before archiving and deleting it. A main rationale for this is that spreadsheets aren't the proper way to store 
          relational data like the app has, and the Sheet is becoming very cumbersome. Secondarily, I'd prefer some distance between 
          my personal Google account, the Pocket Frogs community, and Google in general; moving to a dedicated website allows me to 
          reclaim some privacy and allow this to continue on as a more 'official' resource than just a pet project.</p>,
      },
      {
        id: 'contribute',
        question: 'How can I contribute?',
        answer: <p>Information about specific frogs doesn't often change, but <Link to="/submit/stats">missing data</Link> and 
          errors can be reported if you spot them. Primarily, we need reports of frog pairs that produce a glass or chroma result when bred, 
          which can be submitted through the Mutations <Link to="/submit/mutations">submission page</Link>. Additionally, a 
          sizable amount of the site is AI generated, so I will eventually be taking contributions for art, coding, etc. once I 
          have the proper mechanisms in place to do so </p>,
      },
    ],
  },
  {
    id: 'data',
    title: 'About the Data',
    items: [
      {
        id: 'values',
        question: 'What data points does the site collect?',
        answer: <p>The main data points are the frog's value, speed, and stamina values. We also collect validated breeding pairs 
          resulting in either expected result frogs or mutations. All of the above are user-collected to validate the accuracy 
          of the information that may not be accurately represented in app decompilation. Other resources are also displayed 
          but not user collected, such as app store changelogs, awards and weekly sets, and scenery.</p>,
      },
      {
        id: 'what-is-mutation',
        question: 'What do you mean by Mutations?',
        answer: <p>The game has a mechanic where, when breeding two frogs together, a potential resulting frog 
          can have either the chroma or glass attributes replace an original one. While the pairings where this 
          happens are determined pseudo-randomly, they are pre-calculated by the app and are the same for every player.</p>,
      },
      {
        id: 'mutation-example',
        question: 'How can I know if I found a mutation?',
        answer: <p>When breeding two frogs, the potential results of a breeding attempt are displayed. 
          If you notice that one of the results has either Glass as the base color or Chroma as the secondary color, 
          this is a pair that results in a mutation. When breeding frogs that start with Glass or Chroma attributes, 
          there will be one less resulting frog, meaning an odd number of results. This is because that mutation is 
          already present via another combination of traits, so it displays as one result instead of displaying the same 
          potential result frog again.</p>,
      },      
      {
        id: 'frog-ids',
        question: 'What is the meaning behind the numbers like 18:11:0?',
        answer: <p>Rather than using full readable names of frogs, the game encodes each combination of attributes as a 
          three-digit sequence. The first is the base/primary color, the second is the accent/secondary color, 
          and the third is the breed/pattern. In the game code, some resources also add a fourth digit to the beginning 
          to indicate quantity. For example, the Weekly Set <Link to="/weekly?sort=date&dir=desc&q=2010-48">Bullseye</Link> has 
          8 frogs but is encoded by the game as only two values - 4:19:11:27 and 4:4:3:27</p>,
      },
      {
        id: 'site-frog-strings',
        question: 'How does the site construct and remember sets of frogs?',
        answer: <p>The game uses the <Link to="/faq#frog-ids">4-digit frog IDs</Link> concatenated with commas to represent sets of frogs. 
          To widen compatibility and accommodate additional features, this site lists all frogs individually (eliminating the quantity digit) 
          and uses underscores instead of commas. For example, this site would encode the{' '}
          <Link to="/weekly?sort=date&dir=desc&q=2010-48">Bullseye</Link> set as
          19:11:27_19:11:27_19:11:27_19:11:27_4:3:27_4:3:27_4:3:27_4:3:27 instead of 4:19:11:27,4:4:3:27.</p>,
      },
    ],
  }, 
// Some AI-generated defaults. Good questions to answer so I'll keep them, but want to answer and structure them properly later.
//      //      {
//        id: 'spoilers',
//        question: 'Why are some combinations hidden?',
//        answer: <p>Known Glass and Chroma mutations count as spoilers. Turn Spoilers on in the settings menu (the gear icon) to show them.</p>,
//      },
//      {
//        id: 'settings',
//        question: 'What do the other settings do?',
//        answer: <p>They set the theme, the sort order of breed and color lists, which platform's app updates you see by default, and whether you enter frogs with dropdowns or by typing an exact ID or name.</p>,
//      },
  {
    id: 'accounts',
    title: 'Accounts and Privacy',
    items: [
      {
        id: 'require-login',
        question: 'Do I have to have an account to use this site?',
        answer: <p>No, there are no restrictions on accessing data about the game based on being logged in. The site is fully navigable 
          without an account, including features like downloads and calculators.</p>,
      },
      {
        id: 'login-needed',
        question: 'What is the login needed for?',
        answer: <p>Currently, login is only needed for certain features that need to be uniquely identified to a particular user. An example is 
          receiving credit for Mutation submissions and marking Weekly Sets as 'redeemed', since both data sets need to be associated with the 
          user that wants to track them. Users identified as mods and admins require accounts to perform the tasks associated with those roles. Additional 
          features are still under development and will be implemented as they are completed, with login only required for those that need a 
          unique user to be identified in order to function.</p>,
      },
      {
        id: 'account-data',
        question: 'What data does this site store about my account?',
        answer: <p>When connecting a service, only the lowest possible level of OAuth/OIDC information from a service is requested. The site 
          will only use the information to properly identify and authenticate users, which requires storing the username, user ID, and email address 
          provided by that service. Other information will likely be provided by the service's authentication endpoint, but the site will ignore and discard it.</p>,
      },
      {
        id: 'local-accounts',
        question: 'Why can\'t I create an account with a username and password?',
        answer: <p>Maintaining local accounts requires solid resources, reliability, and security. Connecting to external authentication providers
          offloads lots of those concerns as well as providing other benefits. For example, larger providers have better detection for false/bot accounts and
          are on the cutting edge of modern cybersecurity measures to reduce the odds of compromising accounts. This also reduces the potential fallout from 
          a breach of this site's data, as little to none of it could be discovered by normal, public means.</p>,
      },
      {
        id: 'more-login-providers',
        question: 'Are you going to support logging in with [service]?',
        answer: <p>I'll try to support as many services as I can, but I won't make any promises that I can't keep. For example, Reddit has 
          heavily restricted access to their API/Auth endpoints and I have been repeatedly denied a developer account to connect to them. 
          Until I'm able to secure that account, I can't use Reddit for authentication. If you'd like to recommend an authentication service,
          please wait until my contact mechanisms are in place and I can work to incorporate them.</p>,
      },
    ],
  },
  {
    id: 'site-dev',
    title: 'Development',
    items: [
      {
        id: 'affiliation',
        question: 'Is this site affiliated with NimbleBit?',
        answer: <p>No, this is an unofficial fan project and isn't affiliated with or endorsed by NimbleBit or any associated entities.</p>,
      },
      {
        id: 'ai',
        question: 'Does the site use Artificial Intelligence?',
        answer: <p>Yes, this site was developed and built primarily with the help of Claude Code, but it doesn't use any AI to function.
          All data is contributed either by the community or my scraping of the app, and any calculations/other functions are done by 
          hard-coded algorithms or installed modules that act independently of connected services.</p>,
      },
      {
        id: 'infrastructure',
        question: 'What infrastructure is supporting the site?',
        answer: <p>This site is hosted on servers that I personally own and maintain, hosted in colocation facilities in the US.
          Currently, the base site is delivered by two servers running a Docker environment sitting behind a Cloudflare load balancer. 
          The site also requires a worker service that is run on one primary server, with the other server standing by as a hot backup.
          Both servers use various monitoring services to failover automatically between them to support reasonable uptime and availability.
          Additionally, both servers stream data between them to prevent data loss in the event of a failure on the primary server, and 
          the site data from both servers are regularly backed up to my personal NAS storage in the event the hosting setup fails catastrophically.</p>,
      },
      {
        id: 'funding',
        question: 'How is this site funded?',
        answer: <p>This site is entirely supported by my personal funds, and will never be monetized. Additionally, I will never accept 
          donations or sponsorships in order to prevent potential conflicts of interest or concerns about site integrity. If you are aware of claims
          regarding sponsorship, affiliations, or other forms of support, please contact me directly at server@cjmlax.com until the contact form is available.</p>,
      },
    ],
  },
  {
    id: 'credit',
    title: 'Credit',
    items: [
      {
        id: 'rilinium',
        question: 'rilinium',
        answer: <p>Thank you to <a href="https://github.com/rilinium" target="_blank" rel="noopener noreferrer">rilinium</a> for granting me 
        permission to use their <a href="https://splashdex.rilinium.com/" target="_blank" rel="noopener noreferrer">Splashdex</a> site to pull code 
        and ideas from. In particular, the decoding and rendering of frogs based on search and scraping the NimbleBit site for the Weekly Sets.</p>,
      },
      {
        id: 'KielaSandros',
        question: 'KielaSandros',
        answer: <p>Thank you to Pocket Frogs Discord user KielaSandros for their various published calculators. In particular, 
          the <a href="https://docs.google.com/spreadsheets/d/1BYzcCfiLcuTSZZOqb_iI85S5p5PZiOeT1BaFWLKLMpM/edit?usp=sharing" target="_blank" rel="noopener noreferrer">Pair Predictor</a> (
            and the additional contributors named there), which generated the NoMu Color Wheel and inspired my Color Wheel page and its various calculations.</p>,
      },
    ],
  },
];

// ── Page ──────────────────────────────────────────────────────────────────────

export default function Faq() {
  const { hash, key } = useLocation();
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [tocOpen, setTocOpen] = useState(false);

  // Go to the question or section in the URL's #id, on load and whenever a link
  // points to one. A question is also opened, focused and briefly highlighted;
  // the others stay as they are. `key` changes on every navigation, so following
  // a link to the current #id again repeats this.
  useEffect(() => {
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (!target) return;
    // Opening fires onToggle, which records it in `open`.
    if (target instanceof HTMLDetailsElement) target.open = true;
    target.scrollIntoView();
    if (!(target instanceof HTMLDetailsElement)) return;

    target.focus({ preventScroll: true }); // Tab continues from here
    void target.offsetWidth; // restarts the animation if it was just removed
    target.classList.add('faq-highlight');
    return () => target.classList.remove('faq-highlight');
  }, [hash, key]);

  const setItemOpen = (id: string, isOpen: boolean) =>
    setOpen(prev => {
      if (prev.has(id) === isOpen) return prev;
      const next = new Set(prev);
      if (isOpen) next.add(id); else next.delete(id);
      return next;
    });

  return (
    <div className="faq">
      <div className="faq-main">
        <h1>FAQ</h1>
        {FAQ.map(section => (
          <section key={section.id} id={section.id} className="faq-section">
            <h2 className="faq-section-title">{section.title}</h2>
            {section.items.map(item => (
              <details
                key={item.id}
                id={item.id}
                className="faq-item"
                tabIndex={-1}
                open={open.has(item.id)}
                onToggle={e => setItemOpen(item.id, e.currentTarget.open)}
              >
                <summary className="faq-question">
                  <span>{item.question}</span>
                  <span className="weekly-expand-arrow" aria-hidden="true">▼</span>
                </summary>
                <div className="faq-answer">{item.answer}</div>
              </details>
            ))}
          </section>
        ))}
      </div>

      <aside className="faq-toc-wrap">
        <nav className={`frog-card faq-toc${tocOpen ? ' open' : ''}`} aria-label="FAQ contents">
          <button
            className="faq-toc-toggle"
            onClick={() => setTocOpen(o => !o)}
            aria-expanded={tocOpen}
          >
            <span className="daily-frog-panel-label">Contents</span>
            <span className={`weekly-expand-arrow${tocOpen ? ' open' : ''}`} aria-hidden="true">▼</span>
          </button>
          <span className="daily-frog-panel-label faq-toc-label">Contents</span>
          <ol className="faq-toc-list">
            {FAQ.map(section => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="faq-toc-section" onClick={() => setTocOpen(false)}>
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </aside>
    </div>
  );
}
