import { useState, useEffect } from "react";
import { RefreshCw, ExternalLink, Clock, Tag } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

export default function Dashboard() {
  const [summaries, setSummaries] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scraping, setScraping] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [sumRes, artRes] = await Promise.all([
        fetch("/api/summaries"),
        fetch("/api/articles"),
      ]);
      setSummaries(await sumRes.json());
      setArticles(await artRes.json());
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleScrape = async () => {
    setScraping(true);
    try {
      await fetch("/api/trigger-scrape", { method: "POST" });
      alert("Scraping started. This may take a few minutes.");
    } catch (error) {
      console.error("Error triggering scrape:", error);
    } finally {
      setScraping(false);
    }
  };

  return (
    <div className="p-8">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Dashboard</h2>
          <p className="text-slate-500 mt-1">Latest security news and AI summaries</p>
        </div>
        <button
          onClick={handleScrape}
          disabled={scraping}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-5 h-5 ${scraping ? "animate-spin" : ""}`} />
          {scraping ? "Scraping..." : "Trigger Scrape"}
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center items-center h-64">
          <RefreshCw className="w-8 h-8 animate-spin text-indigo-600" />
        </div>
      ) : (
        <div className="space-y-12">
          {/* Summaries Section */}
          <section>
            <h3 className="text-xl font-semibold text-slate-800 mb-6 flex items-center gap-2">
              <Tag className="w-5 h-5 text-indigo-500" />
              AI Category Summaries
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {summaries.length === 0 ? (
                <p className="text-slate-500 col-span-full">No summaries available yet.</p>
              ) : (
                summaries.map((summary) => (
                  <div key={summary.id} className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-indigo-50 text-indigo-700">
                        {summary.category}
                      </span>
                      <span className="text-xs text-slate-400 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatDistanceToNow(new Date(summary.created_at), { addSuffix: true })}
                      </span>
                    </div>
                    <div className="prose prose-sm prose-slate max-w-none">
                      {/* Render markdown-like list if it exists */}
                      <div className="text-slate-600 whitespace-pre-wrap leading-relaxed">
                        {summary.summary_text}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Recent Articles Section */}
          <section>
            <h3 className="text-xl font-semibold text-slate-800 mb-6 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-500" />
              Recent Articles
            </h3>
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
              <ul className="divide-y divide-slate-100">
                {articles.length === 0 ? (
                  <li className="p-6 text-center text-slate-500">No articles found.</li>
                ) : (
                  articles.map((article) => (
                    <li key={article.id} className="p-6 hover:bg-slate-50 transition-colors">
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex-1">
                          <a
                            href={article.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-lg font-medium text-slate-900 hover:text-indigo-600 flex items-center gap-2 group"
                          >
                            {article.title}
                            <ExternalLink className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </a>
                          <p className="text-sm text-slate-500 mt-2 line-clamp-2">
                            {article.content}
                          </p>
                          <div className="flex items-center gap-4 mt-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-slate-100 text-slate-600">
                              {article.category}
                            </span>
                            <span className="text-xs text-slate-400 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {formatDistanceToNow(new Date(article.created_at), { addSuffix: true })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
