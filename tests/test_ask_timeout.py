"""Test the UI gateway's request-specific timeout without remote services."""
import os
import unittest
from unittest.mock import patch, AsyncMock, MagicMock
import httpx
from fastapi.testclient import TestClient
import app as gateway


class AskTimeoutTests(unittest.TestCase):
    def test_ask_gets_longer_timeout_other_routes_unchanged(self):
        client=TestClient(gateway.app)
        for path, expected in [('/api/python-intelligence/ask',240),('/api/projects',90)]:
            backend=MagicMock()
            backend.request=AsyncMock(return_value=httpx.Response(200,json={'status':'FOUND'}))
            manager=MagicMock()
            manager.__aenter__=AsyncMock(return_value=backend)
            manager.__aexit__=AsyncMock(return_value=False)
            with patch.dict(os.environ,{'CI_PYTHON_ASK_TIMEOUT_SECONDS':'240'}),patch('app.httpx.AsyncClient',return_value=manager) as factory:
                response=client.get('/ui/api'+path,params={'project_path':'example','question':'test'})
            self.assertEqual(response.status_code,200)
            self.assertEqual(factory.call_args.kwargs['timeout'].read,expected)
            self.assertEqual(factory.call_args.kwargs['timeout'].connect,5)
            self.assertEqual(response.json(),{'status':'FOUND'})

    def test_real_timeout_is_reported_with_configured_limit(self):
        client=TestClient(gateway.app)
        backend=MagicMock()
        backend.request=AsyncMock(side_effect=httpx.ReadTimeout('slow'))
        manager=MagicMock()
        manager.__aenter__=AsyncMock(return_value=backend)
        manager.__aexit__=AsyncMock(return_value=False)
        with patch.dict(os.environ,{'CI_PYTHON_ASK_TIMEOUT_SECONDS':'300'}),patch('app.httpx.AsyncClient',return_value=manager):
            result=client.get('/ui/api/api/python-intelligence/ask',params={'project_path':'example','question':'test'})
        self.assertEqual(result.status_code,504)
        self.assertIn('300-second',result.json()['detail'])

    def test_timeout_setting_is_bounded(self):
        for value,expected in [('bad',240),('1',90),('9000',600)]:
            with patch.dict(os.environ,{'CI_PYTHON_ASK_TIMEOUT_SECONDS':value}):
                self.assertEqual(gateway.ask_timeout_seconds(),expected)


if __name__=='__main__':
    unittest.main()
