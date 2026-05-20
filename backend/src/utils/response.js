function ok(res, data = {}) {
  res.json({ code: 0, message: 'success', data });
}

function fail(res, message = '操作失败', status = 400) {
  res.status(status).json({ code: 1, message, data: null });
}

module.exports = { ok, fail };
