import { useState, useEffect } from "react";
import { Plus, Trash2, Edit2, Globe, Check, X } from "lucide-react";

export default function SiteManagement() {
  const [sites, setSites] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({ name: "", url: "", selector: "", link_selector: "", type: "html" });

  useEffect(() => {
    fetchSites();
  }, []);

  const fetchSites = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/sites");
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`HTTP error! status: ${res.status}, body: ${text.substring(0, 100)}`);
      }
      setSites(await res.json());
    } catch (error) {
      console.error("Error fetching sites:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (id?: number) => {
    try {
      const method = id ? "PUT" : "POST";
      const url = id ? `/api/sites/${id}` : "/api/sites";
      
      await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      
      setEditingId(null);
      setFormData({ name: "", url: "", selector: "", link_selector: "", type: "html" });
      fetchSites();
    } catch (error) {
      console.error("Error saving site:", error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this site?")) return;
    try {
      await fetch(`/api/sites/${id}`, { method: "DELETE" });
      fetchSites();
    } catch (error) {
      console.error("Error deleting site:", error);
    }
  };

  const startEdit = (site: any) => {
    setEditingId(site.id);
    setFormData({ name: site.name, url: site.url, selector: site.selector, link_selector: site.link_selector, type: site.type || "html" });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setFormData({ name: "", url: "", selector: "", link_selector: "", type: "html" });
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h2 className="text-3xl font-bold text-slate-900 tracking-tight">Site Management</h2>
          <p className="text-slate-500 mt-1">Configure target websites for scraping</p>
        </div>
        <button
          onClick={() => setEditingId(0)}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add Site
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-6 py-4 font-semibold text-slate-700">Name</th>
              <th className="px-6 py-4 font-semibold text-slate-700">Type</th>
              <th className="px-6 py-4 font-semibold text-slate-700">URL</th>
              <th className="px-6 py-4 font-semibold text-slate-700">Article Selector</th>
              <th className="px-6 py-4 font-semibold text-slate-700">Link Selector</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {editingId === 0 && (
              <tr className="bg-indigo-50/50">
                <td className="px-6 py-4">
                  <input
                    type="text"
                    placeholder="Site Name"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </td>
                <td className="px-6 py-4">
                  <select
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  >
                    <option value="html">HTML</option>
                    <option value="rss">RSS</option>
                  </select>
                </td>
                <td className="px-6 py-4">
                  <input
                    type="text"
                    placeholder="https://example.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    value={formData.url}
                    onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                  />
                </td>
                <td className="px-6 py-4">
                  <input
                    type="text"
                    placeholder=".article-item"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                    value={formData.selector}
                    onChange={(e) => setFormData({ ...formData, selector: e.target.value })}
                    disabled={formData.type === 'rss'}
                  />
                </td>
                <td className="px-6 py-4">
                  <input
                    type="text"
                    placeholder="a.title"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                    value={formData.link_selector}
                    onChange={(e) => setFormData({ ...formData, link_selector: e.target.value })}
                    disabled={formData.type === 'rss'}
                  />
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex justify-end gap-2">
                    <button onClick={() => handleSave()} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors">
                      <Check className="w-5 h-5" />
                    </button>
                    <button onClick={cancelEdit} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                </td>
              </tr>
            )}
            
            {loading ? (
              <tr>
                <td colSpan={6} className="px-6 py-8 text-center text-slate-500">Loading sites...</td>
              </tr>
            ) : sites.length === 0 && editingId !== 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-8 text-center text-slate-500">No sites configured. Add one to start scraping.</td>
              </tr>
            ) : (
              sites.map((site) => (
                <tr key={site.id} className="hover:bg-slate-50 transition-colors">
                  {editingId === site.id ? (
                    <>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                          value={formData.name}
                          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <select
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none bg-white"
                          value={formData.type}
                          onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                        >
                          <option value="html">HTML</option>
                          <option value="rss">RSS</option>
                        </select>
                      </td>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                          value={formData.url}
                          onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                          value={formData.selector}
                          onChange={(e) => setFormData({ ...formData, selector: e.target.value })}
                          disabled={formData.type === 'rss'}
                        />
                      </td>
                      <td className="px-6 py-4">
                        <input
                          type="text"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                          value={formData.link_selector}
                          onChange={(e) => setFormData({ ...formData, link_selector: e.target.value })}
                          disabled={formData.type === 'rss'}
                        />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => handleSave(site.id)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors">
                            <Check className="w-5 h-5" />
                          </button>
                          <button onClick={cancelEdit} className="p-2 text-slate-400 hover:bg-slate-100 rounded-lg transition-colors">
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-6 py-4 font-medium text-slate-900 flex items-center gap-2">
                        <Globe className="w-4 h-4 text-slate-400" />
                        {site.name}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        <span className={`px-2 py-1 rounded-md text-xs font-medium ${site.type === 'rss' ? 'bg-orange-100 text-orange-700' : 'bg-blue-100 text-blue-700'}`}>
                          {site.type === 'rss' ? 'RSS' : 'HTML'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-600 truncate max-w-xs" title={site.url}>{site.url}</td>
                      <td className="px-6 py-4 text-slate-600 font-mono text-sm">{site.type === 'rss' ? '-' : site.selector}</td>
                      <td className="px-6 py-4 text-slate-600 font-mono text-sm">{site.type === 'rss' ? '-' : site.link_selector}</td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => startEdit(site)} className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors">
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(site.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
