import axios from "axios";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Mail,
  Tag,
  User,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
// const Applications = [
//   {
//     _id: "1",
//     company: "Tech Corp",
//     category: "Software",
//     user: { name: "John Doe", email: "john@example.com" },
//     createAt: "2024-03-10T12:00:00Z",
//     status: "approved",
//   },
//   {
//     _id: "2",
//     company: "Health Solutions",
//     category: "Healthcare",
//     user: { name: "Jane Smith", email: "jane@example.com" },
//     createAt: "2024-03-08T10:30:00Z",
//     status: "pending",
//   },
//   {
//     _id: "3",
//     company: "EduLearn",
//     category: "Education",
//     user: { name: "Alice Johnson", email: "alice@example.com" },
//     createAt: "2024-03-05T09:15:00Z",
//     status: "rejected",
//   },
// ];
const getStatusColor = (status: any) => {
  switch (status.toLowerCase()) {
    case "approved":
      return "bg-green-100 text-green-800";
    case "rejected":
      return "bg-red-100 text-red-800";
    default:
      return "bg-yellow-100 text-yellow-800";
  }
};
const index = () => {
  const [searchTerm, setsearchTerm] = useState("");
  const [filter, setFilter] = useState("all");
  const [data, setdata] = useState<any>([]);
  useEffect(() => {
    const fetchdata = async () => {
      try {
        const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
        const res = await axios.get(`${API}/application`);
        setdata(res.data);
      } catch (error) {
        console.log(error);
      }
    };
    fetchdata();
  }, []);
  // console.log(data);
  const filteredapplications = data.filter((application: any) => {
    const company = (application.company || "").toLowerCase();
    const category = (application.category || "").toLowerCase();
    const applicantName = (application.user?.name || application.user?.email || "").toLowerCase();
    const status = (application.status || "pending").toLowerCase();
    const q = searchTerm.toLowerCase();

    const searchmatch = company.includes(q) || category.includes(q) || applicantName.includes(q);
    if (filter === "all") return searchmatch;
    if (filter === "approved") return searchmatch && (status === "approved" || status === "accepted");
    return searchmatch && status === filter;
  });
  const handleacceptandreject = async (id: any, action: any) => {
    try {
      const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";
      const res = await axios.put(
        `${API}/application/${id}`,
        { action }
      );
      const updateappliacrtion = data.map((app: any) =>
        app._id === id ? res.data.data : app
      );
      setdata(updateappliacrtion);
      toast.success("updated successfully");
    } catch (error) {
      console.log(error);
      toast.error("error updating");
    }
  };
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white rounded-lg shadow-sm">
          {/* Header */}
          <div className="border-b border-gray-200 px-6 py-4">
            <h1 className="text-2xl font-bold text-gray-900">Applications</h1>
            <p className="mt-1 text-sm text-gray-500">
              Manage and review all applications
            </p>
          </div>

          {/* Filters and Search */}
          <div className="p-4 sm:p-6 border-b border-gray-200">
            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
              <div className="flex-1 w-full">
                <div className="relative">
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setsearchTerm(e.target.value)}
                    placeholder="Search by company, category, or applicant..."
                    className="text-black w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <Mail className="absolute top-3 left-3 text-gray-400" />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setFilter("all")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    filter === "all"
                      ? "bg-blue-100 text-blue-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setFilter("pending")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    filter === "pending"
                      ? "bg-yellow-100 text-yellow-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  Pending
                </button>
                <button
                  onClick={() => setFilter("approved")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    filter === "approved"
                      ? "bg-green-100 text-green-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  Approved
                </button>
                <button
                  onClick={() => setFilter("rejected")}
                  className={`px-4 py-2 rounded-lg text-sm font-medium ${
                    filter === "rejected"
                      ? "bg-red-100 text-red-800"
                      : "bg-gray-100 text-gray-800"
                  }`}
                >
                  Rejected
                </button>
              </div>
            </div>
          </div>
          {/* Mobile Card View */}
          <div className="md:hidden divide-y divide-gray-200">
            {filteredapplications.map((application: any) => (
              <div key={application._id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-gray-900">{application.company}</div>
                    <div className="text-xs text-gray-500">{application.category}</div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 inline-flex text-xs font-semibold rounded-full ${getStatusColor(
                      application.status || "pending"
                    )}`}
                  >
                    {application.status || "pending"}
                  </span>
                </div>
                <div className="text-xs text-gray-600">
                  <div>{application.user?.name || application.user?.email || "Student"}</div>
                  {application.user?.email && <div className="text-gray-500">{application.user.email}</div>}
                  <div className="mt-1 text-gray-500">
                    Applied: {application.createdAt ? new Date(application.createdAt).toISOString().split("T")[0] : "N/A"}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <Link href={`/detailapplication/${application._id}`} className="text-xs font-semibold text-blue-600 hover:underline">
                    View Details
                  </Link>
                  <div className="flex items-center space-x-3">
                    <button onClick={() => handleacceptandreject(application._id, "accepted")} className="text-green-600 hover:text-green-900" aria-label="Approve">
                      <CheckCircle2 className="h-5 w-5" />
                    </button>
                    <button onClick={() => handleacceptandreject(application._id, "rejected")} className="text-red-600 hover:text-red-900" aria-label="Reject">
                      <XCircle className="h-5 w-5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Applications List (Tablet/Desktop) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                  >
                    Company & Category
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                  >
                    Applicant
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                  >
                    Applied Date
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredapplications.map((application: any) => (
                  <tr key={application._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10 flex items-center justify-center bg-blue-100 rounded-full">
                          <Building2 className="h-5 w-5 text-blue-600" />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {application.company}
                          </div>
                          <div className="flex items-center text-sm text-gray-500">
                            <Tag className="h-4 w-4 mr-1" />
                            {application.category}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10 flex items-center justify-center bg-gray-100 rounded-full">
                          <User className="h-5 w-5 text-gray-600" />
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900">
                            {application.user?.name || application.user?.email || "Student"}
                          </div>
                          <div className="text-sm text-gray-500">
                            {application.user?.email || ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-sm text-gray-500">
                        <Calendar className="h-4 w-4 mr-1" />
                        {application.createdAt
                          ? new Date(application.createdAt).toISOString().split("T")[0]
                          : "N/A"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(
                          application.status || "pending"
                        )}`}
                      >
                        {application.status || "pending"}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <div className="flex items-center space-x-3">
                        <Link
                          href={`/detailapplication/${application._id}`}
                          className="text-blue-600 hover:text-blue-900"
                        >
                          View Details
                        </Link>
                        <button
                          onClick={() => {
                            handleacceptandreject(application._id, "accepted");
                            /* Handle approve */
                          }}
                          className="text-green-600 hover:text-green-900"
                        >
                          <CheckCircle2 className="h-5 w-5" />
                        </button>
                        <button
                          onClick={() => {
                            handleacceptandreject(application._id, "rejected");
                            /* Handle reject */
                          }}
                          className="text-red-600 hover:text-red-900"
                        >
                          <XCircle className="h-5 w-5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default index;
