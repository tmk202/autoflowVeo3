import requests
import json
import time
import base64

# API Base URL
BASE_URL = "http://localhost:3000/api"

class AutoFlowAPI:
    def __init__(self, base_url=BASE_URL):
        self.base_url = base_url
    
    def health_check(self):
        """Kiểm tra server có đang chạy không"""
        response = requests.get(f"{self.base_url}/health")
        return response.json()
    
    def get_status(self):
        """Lấy trạng thái hiện tại của extension"""
        response = requests.get(f"{self.base_url}/status")
        return response.json()
    
    def create_text_to_video_job(self, prompts, download_folder="API Downloads", 
                                  repeat_count=1, model="default", 
                                  aspect_ratio="landscape", start_from=1):
        """Tạo job Text-to-Video"""
        data = {
            "mode": "text-to-video",
            "prompts": prompts,
            "downloadFolder": download_folder,
            "repeatCount": repeat_count,
            "model": model,
            "aspectRatio": aspect_ratio,
            "startFrom": start_from
        }
        response = requests.post(f"{self.base_url}/jobs/create", json=data)
        return response.json()
    
    def create_image_to_video_job(self, prompts, image_paths, 
                                   download_folder="API Downloads",
                                   repeat_count=1, model="default",
                                   aspect_ratio="landscape"):
        """Tạo job Image-to-Video"""
        # Convert images to base64
        images = []
        for path in image_paths:
            with open(path, 'rb') as f:
                image_data = base64.b64encode(f.read()).decode('utf-8')
                ext = path.split('.')[-1].lower()
                mime_type = f"image/{ext}" if ext != 'jpg' else "image/jpeg"
                images.append({
                    "dataUrl": f"data:{mime_type};base64,{image_data}",
                    "name": path.split('/')[-1],
                    "type": mime_type
                })
        
        data = {
            "mode": "image-to-video",
            "prompts": prompts,
            "images": images,
            "downloadFolder": download_folder,
            "repeatCount": repeat_count,
            "model": model,
            "aspectRatio": aspect_ratio
        }
        response = requests.post(f"{self.base_url}/jobs/create", json=data)
        return response.json()
    
    def start_queue(self, run_on_current_page=False):
        """Bắt đầu xử lý queue"""
        data = {"runOnCurrentPage": run_on_current_page}
        response = requests.post(f"{self.base_url}/jobs/start", json=data)
        return response.json()
    
    def stop_queue(self):
        """Dừng queue"""
        response = requests.post(f"{self.base_url}/jobs/stop")
        return response.json()
    
    def pause_queue(self):
        """Tạm dừng/Tiếp tục queue"""
        response = requests.post(f"{self.base_url}/jobs/pause")
        return response.json()
    
    def get_queue(self):
        """Lấy danh sách jobs trong queue"""
        response = requests.get(f"{self.base_url}/jobs/list")
        return response.json()
    
    def delete_job(self, job_id):
        """Xóa một job"""
        response = requests.delete(f"{self.base_url}/jobs/{job_id}")
        return response.json()
    
    def clear_queue(self):
        """Xóa toàn bộ queue"""
        response = requests.delete(f"{self.base_url}/jobs")
        return response.json()
    
    def reset_job(self, job_id):
        """Reset một job về trạng thái pending"""
        response = requests.post(f"{self.base_url}/jobs/{job_id}/reset")
        return response.json()
    
    def get_failed_tasks(self):
        """Lấy danh sách tasks bị lỗi"""
        response = requests.get(f"{self.base_url}/jobs/failed")
        return response.json()
    
    def get_settings(self):
        """Lấy settings hiện tại"""
        response = requests.get(f"{self.base_url}/settings")
        return response.json()
    
    def update_settings(self, settings):
        """Cập nhật settings"""
        response = requests.post(f"{self.base_url}/settings", json=settings)
        return response.json()
    
    def wait_for_completion(self, check_interval=5):
        """Đợi cho đến khi queue hoàn thành"""
        print("⏳ Waiting for queue to complete...")
        while True:
            status = self.get_status()
            if not status.get('success'):
                print("❌ Failed to get status")
                break
            
            data = status.get('data', {})
            if not data.get('isRunning'):
                print("✅ Queue completed!")
                break
            
            print(f"📊 Progress: Job {data.get('currentJobIndex', 0) + 1}/{data.get('totalJobs', 0)}, "
                  f"Task {data.get('currentTaskIndex', 0) + 1}, "
                  f"Downloaded: {data.get('downloadedVideos', 0)} videos")
            
            time.sleep(check_interval)


# ============================================
# EXAMPLES
# ============================================

def example_text_to_video():
    """Ví dụ: Tạo video từ text"""
    api = AutoFlowAPI()
    
    # 1. Kiểm tra server
    print("1. Checking server health...")
    health = api.health_check()
    print(f"   Server status: {health}")
    
    # 2. Tạo job
    print("\n2. Creating Text-to-Video job...")
    prompts = [
        "A beautiful sunset over the ocean with waves crashing on the shore",
        "A cat playing with a ball of yarn in a cozy living room",
        "A futuristic city with flying cars and neon lights at night"
    ]
    
    result = api.create_text_to_video_job(
        prompts=prompts,
        download_folder="Python API Test",
        repeat_count=2,
        model="default",
        aspect_ratio="landscape"
    )
    print(f"   Job created: {result}")
    
    # 3. Bắt đầu queue
    print("\n3. Starting queue...")
    start_result = api.start_queue()
    print(f"   Queue started: {start_result}")
    
    # 4. Đợi hoàn thành
    api.wait_for_completion()
    
    # 5. Kiểm tra kết quả
    print("\n5. Checking results...")
    final_status = api.get_status()
    print(f"   Final status: {final_status}")
    
    failed = api.get_failed_tasks()
    print(f"   Failed tasks: {failed}")


def example_image_to_video():
    """Ví dụ: Tạo video từ ảnh"""
    api = AutoFlowAPI()
    
    # Đường dẫn đến các ảnh
    image_paths = [
        "path/to/image1.jpg",
        "path/to/image2.png"
    ]
    
    prompts = [
        "Make this image come to life with gentle movement",
        "Add cinematic motion to this scene"
    ]
    
    result = api.create_image_to_video_job(
        prompts=prompts,
        image_paths=image_paths,
        download_folder="I2V Test",
        repeat_count=1,
        model="veo3_quality",
        aspect_ratio="portrait"
    )
    
    print(f"Job created: {result}")
    
    # Start queue
    api.start_queue()
    api.wait_for_completion()


def example_batch_processing():
    """Ví dụ: Xử lý hàng loạt"""
    api = AutoFlowAPI()
    
    # Tạo nhiều jobs
    jobs = []
    
    # Job 1: Landscape videos
    job1 = api.create_text_to_video_job(
        prompts=["Landscape scene 1", "Landscape scene 2"],
        download_folder="Batch/Landscape",
        aspect_ratio="landscape"
    )
    jobs.append(job1)
    
    # Job 2: Portrait videos
    job2 = api.create_text_to_video_job(
        prompts=["Portrait scene 1", "Portrait scene 2"],
        download_folder="Batch/Portrait",
        aspect_ratio="portrait"
    )
    jobs.append(job2)
    
    print(f"Created {len(jobs)} jobs")
    
    # Start processing
    api.start_queue()
    api.wait_for_completion()
    
    # Check results
    queue = api.get_queue()
    print(f"Queue status: {queue}")


def example_monitor_progress():
    """Ví dụ: Theo dõi tiến độ realtime"""
    api = AutoFlowAPI()
    
    # Create job
    api.create_text_to_video_job(
        prompts=["Test prompt 1", "Test prompt 2", "Test prompt 3"],
        download_folder="Monitor Test"
    )
    
    # Start
    api.start_queue()
    
    # Monitor with custom interval
    while True:
        status = api.get_status()
        if not status.get('success'):
            break
        
        data = status['data']
        if not data['isRunning']:
            print("✅ Completed!")
            break
        
        # Print detailed progress
        print(f"\n{'='*50}")
        print(f"Running: {data['isRunning']}")
        print(f"Paused: {data['isPaused']}")
        print(f"Current Job: {data['currentJobIndex'] + 1}/{data['totalJobs']}")
        print(f"Current Task: {data['currentTaskIndex'] + 1}")
        print(f"Downloaded Videos: {data['downloadedVideos']}")
        print(f"Failed Tasks: {data['failedTasks']}")
        print(f"{'='*50}")
        
        time.sleep(3)


if __name__ == "__main__":
    # Chạy ví dụ
    print("🚀 AutoFlow API Python Example\n")
    
    # Uncomment để chạy ví dụ bạn muốn:
    example_text_to_video()
    # example_image_to_video()
    # example_batch_processing()
    # example_monitor_progress()
