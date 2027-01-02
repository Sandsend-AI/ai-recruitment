// Fictional sample data. Analyses are prewritten, keyed by requirement text.
import type { Demo } from "./index";

const d = (score: number, quote: string, reason: string) => ({ score, quote, reason });
const r = (status: string, quote: string, reason: string, ask: string) => ({ status, quote, reason, ask });
const none = (ask: string) => r("unknown", "", "", ask);

const zhou = `Ming Zhou (fictional candidate)
Looking for: Head of Sales
Date of birth: 1995.03

Jun 2024 - present  Hengtuo Automation  Key Account Director
Sole owner of automotive parts clients in the Yangtze River Delta, with no direct reports
Personally signed CNY 23 million in 2025; largest single contract CNY 12 million
Long-standing contacts with plant and purchasing heads at 40+ manufacturers

Mar 2023 - May 2024  Qiheng Industrial Equipment  Senior Sales Manager
Won 2 key clients within 8 months that the company had failed to land for three years

Oct 2021 - Feb 2023  Nuochuan Electromechanical  Sales Manager
Served factory clients in Suzhou and Wuxi, moving from equipment sales to solution sales

Jul 2017 - Sep 2021  Yuanqiao Bearings  Sales Representative
Handled B2B channels and factory clients

Sep 2013 - Jun 2017  Soochow University  BEng Mechanical Engineering, full-time`;

const lin = `Ruoxi Lin (fictional candidate)
Looking for: Regional Sales Lead
Date of birth: 1994.05

Apr 2020 - present  Yunzhan Software  Sales Manager, East China
Lead a sales team of 8, 5 of whom I hired and trained
Team met its annual target three years in a row, reaching 118% in 2025
Set up weekly pipeline reviews and monthly sales forecasts, with forecast error within 10%
Personally visit 15+ key clients every month
Sell business management software; about 30% of clients are manufacturers
Plan key client rollouts together with product and delivery teams

Jul 2016 - Mar 2020  Yilian Technology  Account Manager
Learned ERP products from scratch and ranked second in the department by year two
Largest personal contract CNY 3.8 million

Sep 2012 - Jun 2016  Southeast University  BA Business Administration, full-time`;

const chen = `Yifan Chen (fictional candidate)
Looking for: Sales Director
Date of birth: 1996.01

May 2021 - present  Boyue Intelligence  Sales Director
In charge of all company sales, with significant growth
Took part in presales and negotiations for manufacturing digitalization projects
Coordinated presales and implementation teams

Mar 2018 - Apr 2021  Xinze Software  Sales Manager
Sold software to small and medium businesses and completed assigned targets
Moved from education into business software and closed a deal alone within 3 months

Sep 2014 - Jun 2018  Binjiang University of Technology (fictional)  BA Marketing, full-time`;

export const demoEn: Demo = {
  job: {
    title: "Head of Sales, East China",
    jd: `Responsibilities:
1. Sell our factory equipment management software in East China and lead the current team of 6 to its annual target
2. Win large manufacturing clients

Requirements:
1. 3+ years of B2B sales
2. Has directly led a sales team of 5 or more
3. Software industry background preferred`,
    needs: [
      { type: "must", text: "3+ years of B2B sales" },
      { type: "must", text: "Has directly led a sales team of 5 or more" },
      { type: "plus", text: "Software industry background" },
    ],
    budget: 35, weeks: 4,
  },
  items: [
    { dim: "stable" },
    { dim: "skill" },
    { type: "must", text: "Has manufacturing client contacts" },
    { type: "must", text: "No more than 2 job changes in the last 5 years" },
    { dim: "team" },
    { dim: "network" },
    { dim: "collab" },
    { type: "must", text: "Has run sales forecasts and pipeline reviews" },
    { type: "must", text: "Has closed a deal above CNY 10 million" },
    { dim: "drive" },
    { type: "plus", text: "Hungry and passionate" },
    { type: "veto", text: "Only manages and avoids meeting clients" },
  ],
  candidates: [
    {
      name: "Ming Zhou", text: zhou,
      analysis: {
        info: {}, periods: [{ kind: "work", name: "Hengtuo Automation", title: "Key Account Director", start: "2024-06", end: "now" }, { kind: "work", name: "Qiheng Industrial Equipment", title: "Senior Sales Manager", start: "2023-03", end: "2024-05" }, { kind: "work", name: "Nuochuan Electromechanical", title: "Sales Manager", start: "2021-10", end: "2023-02" }, { kind: "work", name: "Yuanqiao Bearings", title: "Sales Representative", start: "2017-07", end: "2021-09" }, { kind: "study", name: "Soochow University", title: "BEng Mechanical Engineering", start: "2013-09", end: "2017-06" }],
        risks: [{ kind: "claim", text: "CNY 23 million signed alone in one year is a lot with no team, so the personal share needs checking", quote: "Personally signed CNY 23 million in 2025", ask: "Which of these contracts did you close on your own, and can you show proof?" }],
        education: [{ school: "Soochow University", official: "苏州大学", major: "Mechanical Engineering", degree: "bachelor", mode: "full", level: "211", batch: "first", reason: "A Project 211 university; this major normally admits in the first tier" }],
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
        info: {}, periods: [{ kind: "work", name: "Yunzhan Software", title: "Sales Manager, East China", start: "2020-04", end: "now" }, { kind: "work", name: "Yilian Technology", title: "Account Manager", start: "2016-07", end: "2020-03" }, { kind: "study", name: "Southeast University", title: "BA Business Administration", start: "2012-09", end: "2016-06" }],
        risks: [],
        education: [{ school: "Southeast University", official: "东南大学", major: "Business Administration", degree: "bachelor", mode: "full", level: "985", batch: "first", reason: "A Project 985 university; this major normally admits in the first tier" }],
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
        info: {}, periods: [{ kind: "work", name: "Boyue Intelligence", title: "Sales Director", start: "2021-05", end: "now" }, { kind: "work", name: "Xinze Software", title: "Sales Manager", start: "2018-03", end: "2021-04" }, { kind: "study", name: "Binjiang University of Technology", title: "BA Marketing", start: "2014-09", end: "2018-06" }],
        risks: [{ kind: "vague", text: "The title is Sales Director, but there are no sales figures or team size", quote: "In charge of all company sales, with significant growth", ask: "What did sales grow from and to, and how many people were on the team?" }],
        education: [{ school: "Binjiang University of Technology", official: "滨江理工大学", major: "Marketing", degree: "bachelor", mode: "full", level: "first", batch: "second", reason: "Mostly first-tier admission, but Marketing admits in the second tier" }],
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
