// Fictional sample data. Analyses are prewritten, keyed by requirement text.
import type { Demo } from "./index";

const d = (score: number, quote: string, reason: string) => ({ score, quote, reason });
const r = (status: string, quote: string, reason: string, ask: string) => ({ status, quote, reason, ask });
const none = (ask: string) => r("unknown", "", "", ask);

const zhou = `Ming Zhou (fictional candidate)
Looking for: Head of Sales

Jun 2024 - present  Hengtuo Automation  Key Account Director
Sole owner of automotive parts clients in the Yangtze River Delta, with no direct reports
Personally signed CNY 23 million in 2025; largest single contract CNY 12 million
Long-standing contacts with plant and purchasing heads at 40+ manufacturers

Mar 2023 - May 2024  Qiheng Industrial Equipment  Senior Sales Manager
Won 2 key clients within 8 months that the company had failed to land for three years

Oct 2021 - Feb 2023  Nuochuan Electromechanical  Sales Manager
Served factory clients in Suzhou and Wuxi, moving from equipment sales to solution sales

Jul 2017 - Sep 2021  Yuanqiao Bearings  Sales Representative
Handled B2B channels and factory clients`;

const lin = `Ruoxi Lin (fictional candidate)
Looking for: Regional Sales Lead

Apr 2020 - present  Yunzhan Software  Sales Manager, East China
Lead a sales team of 8, 5 of whom I hired and trained
Team met its annual target three years in a row, reaching 118% in 2025
Set up weekly pipeline reviews and monthly sales forecasts, with forecast error within 10%
Personally visit 15+ key clients every month
Sell business management software; about 30% of clients are manufacturers
Plan key client rollouts together with product and delivery teams

Jul 2016 - Mar 2020  Yilian Technology  Account Manager
Learned ERP products from scratch and ranked second in the department by year two
Largest personal contract CNY 3.8 million`;

const chen = `Yifan Chen (fictional candidate)
Looking for: Sales Director

May 2021 - present  Boyue Intelligence  Sales Director
In charge of all company sales, with significant growth
Took part in presales and negotiations for manufacturing digitalization projects
Coordinated presales and implementation teams

Mar 2018 - Apr 2021  Xinze Software  Sales Manager
Sold software to small and medium businesses and completed assigned targets
Moved from education into business software and closed a deal alone within 3 months`;

export const demoEn: Demo = {
  job: {
    title: "Head of Sales, East China",
    context: "We make equipment management software for factories. The region has 6 salespeople and hit 70% of target last year.",
  },
  forms: {
    boss: {
      goal: "Open up large manufacturing clients in East China within six months, starting with 3 flagship deals.",
      weights: { skill: 3, industry: 4, team: 2, network: 5, collab: 2, drive: 5, learn: 3, stable: 1 },
      must: "Has manufacturing client contacts\nHas closed a deal above CNY 10 million",
      plus: "Hungry and passionate",
      veto: "Only manages and avoids meeting clients",
      budget: 35, weeks: 2, submitted: true,
    },
    hr: {
      goal: "Find someone who will stay at least two years, so we stop refilling this role.",
      weights: { skill: 3, industry: 3, team: 3, network: 2, collab: 4, drive: 3, learn: 3, stable: 5 },
      must: "3+ years of B2B sales\nNo more than 2 job changes in the last 5 years",
      plus: "Software industry background",
      veto: "",
      budget: 28, weeks: 6, submitted: true,
    },
    manager: {
      goal: "Develop the current team of 6 and build a steady sales process.",
      weights: { skill: 5, industry: 3, team: 5, network: 2, collab: 4, drive: 4, learn: 3, stable: 3 },
      must: "3+ years of B2B sales\nHas directly led a sales team of 5 or more\nHas run sales forecasts and pipeline reviews",
      plus: "Software industry background",
      veto: "",
      budget: 35, weeks: 4, submitted: true,
    },
  },
  candidates: [
    {
      name: "Ming Zhou", text: zhou,
      analysis: {
        summary: "Excellent at winning large clients, with solid manufacturing contacts. Has always worked alone, has not led a team, and has changed jobs fairly often in recent years.",
        dims: {
          skill: d(3, "moving from equipment sales to solution sales", "Has solution sales experience, but no sign of managing a sales process"),
          industry: d(4, "Sole owner of automotive parts clients in the Yangtze River Delta", "Has always served manufacturers"),
          team: d(0, "with no direct reports", "The resume states there are no direct reports"),
          network: d(4, "Long-standing contacts with plant and purchasing heads at 40+ manufacturers", "Can reach key decision makers directly"),
          drive: d(4, "Won 2 key clients within 8 months that the company had failed to land for three years", "Has won difficult clients"),
          learn: d(2, "moving from equipment sales to solution sales", "Has changed sales approach before"),
          stable: d(1, "Mar 2023 - May 2024", "Recent jobs have all been short"),
        },
        reqs: {
          "Has manufacturing client contacts": r("yes", "Long-standing contacts with plant and purchasing heads at 40+ manufacturers", "Contacts match the target clients", "Which 3 clients could you move forward within six months, and who decides at each?"),
          "Has closed a deal above CNY 10 million": r("yes", "largest single contract CNY 12 million", "A clear contract above the threshold", "Which key parts of that deal did you handle yourself?"),
          "Hungry and passionate": r("yes", "Won 2 key clients within 8 months that the company had failed to land for three years", "Has a track record with hard clients", "What was the hardest moment, and how did you solve it?"),
          "Only manages and avoids meeting clients": r("no", "Sole owner of automotive parts clients in the Yangtze River Delta", "Works with clients directly", ""),
          "3+ years of B2B sales": r("yes", "Handled B2B channels and factory clients", "In B2B sales since 2017", ""),
          "No more than 2 job changes in the last 5 years": r("yes", "Mar 2023 - May 2024", "2 changes in the last 5 years, right at the limit", "Why did you leave your last two jobs?"),
          "Has directly led a sales team of 5 or more": r("no", "with no direct reports", "No reports now, and no earlier team leadership", "Have you led a project group or coached new hires? How did you manage their targets?"),
          "Has run sales forecasts and pipeline reviews": none("How do you forecast next quarter's sales? Walk us through real numbers."),
          "Software industry background": none("What do you know about software sales cycles and renewals?"),
        },
      },
    },
    {
      name: "Ruoxi Lin", text: lin,
      analysis: {
        summary: "Full experience in leading a team and managing the sales process, with a stable work history. Fewer manufacturing clients, and no record of a contract above CNY 10 million.",
        dims: {
          skill: d(4, "Set up weekly pipeline reviews and monthly sales forecasts", "Has a clear method and measured results"),
          industry: d(2, "about 30% of clients are manufacturers", "Has worked with manufacturers, but not mainly"),
          team: d(4, "Lead a sales team of 8, 5 of whom I hired and trained", "Team size and coaching experience both fit"),
          network: d(2, "Personally visit 15+ key clients every month", "Has a client base; depth in manufacturing needs checking"),
          collab: d(3, "Plan key client rollouts together with product and delivery teams", "Has worked across departments"),
          drive: d(3, "Team met its annual target three years in a row", "Delivers results consistently"),
          learn: d(3, "Learned ERP products from scratch and ranked second in the department by year two", "Picks up new areas quickly"),
          stable: d(4, "Apr 2020 - present", "More than 6 years at the current company"),
        },
        reqs: {
          "Has manufacturing client contacts": r("yes", "about 30% of clients are manufacturers", "Has relevant clients, but depth needs checking", "Which decision makers at manufacturers can you contact directly today?"),
          "Has closed a deal above CNY 10 million": r("no", "Largest personal contract CNY 3.8 million", "Largest personal contract is below the threshold; team deals are not stated", "What was your team's largest contract, and what was your part in it?"),
          "Hungry and passionate": r("yes", "Team met its annual target three years in a row", "Has met targets consistently", "In the hardest year, what did you change to reach the target?"),
          "Only manages and avoids meeting clients": r("no", "Personally visit 15+ key clients every month", "Still meets clients in person", ""),
          "3+ years of B2B sales": r("yes", "Sell business management software", "Selling to businesses since 2016", ""),
          "No more than 2 job changes in the last 5 years": r("yes", "Apr 2020 - present", "No job change in the last 5 years", "Why are you considering a move now?"),
          "Has directly led a sales team of 5 or more": r("yes", "Lead a sales team of 8", "Team size meets the requirement", "What do you do when someone misses target two quarters in a row?"),
          "Has run sales forecasts and pipeline reviews": r("yes", "Set up weekly pipeline reviews and monthly sales forecasts", "Has both the process and the results", ""),
          "Software industry background": r("yes", "Sell business management software", "Same industry", ""),
        },
      },
    },
    {
      name: "Yifan Chen", text: chen,
      analysis: {
        summary: "Job level and industry are relevant, but the resume is general. Team size, contract values and sales figures are missing, so key points need checking first.",
        dims: {
          skill: d(2, "Took part in presales and negotiations for manufacturing digitalization projects", "Relevant experience; personal contribution unclear"),
          industry: d(3, "Took part in presales and negotiations for manufacturing digitalization projects", "Close to our industry"),
          collab: d(2, "Coordinated presales and implementation teams", "Has worked across teams, but gives no results"),
          learn: d(3, "Moved from education into business software and closed a deal alone within 3 months", "Adapted quickly to a new industry"),
          stable: d(3, "May 2021 - present", "More than 5 years in the current job"),
        },
        reqs: {
          "Has manufacturing client contacts": none("Which manufacturers can you contact directly, and at what level?"),
          "Has closed a deal above CNY 10 million": none("What is the largest contract you have handled, and which part was yours?"),
          "Hungry and passionate": none("“Significant growth”: from what to what, and what did you do?"),
          "Only manages and avoids meeting clients": none("How many clients did you meet in person last month?"),
          "3+ years of B2B sales": r("yes", "Sold software to small and medium businesses", "Selling to businesses since 2018", ""),
          "No more than 2 job changes in the last 5 years": r("yes", "May 2021 - present", "Almost no change in the last 5 years", ""),
          "Has directly led a sales team of 5 or more": none("How many direct reports do you have, and which did you hire yourself?"),
          "Has run sales forecasts and pipeline reviews": none("What stages are in your pipeline, and what is the conversion rate at each?"),
          "Software industry background": r("yes", "Moved from education into business software", "Has sold software", ""),
        },
      },
    },
  ],
};
